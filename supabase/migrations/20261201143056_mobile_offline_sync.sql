-- Private receipt ledger: mutation and receipt commit in the same transaction.
create table private.mobile_operation_receipts (
 actor_id uuid not null references public.profiles(id), operation_id uuid not null,
 company_id uuid not null references public.companies(id), request jsonb not null,
 result jsonb not null, created_at timestamptz not null default now(),
 primary key(actor_id,operation_id)
);
alter table private.mobile_operation_receipts enable row level security;
revoke all on private.mobile_operation_receipts from public,anon,authenticated;

create function private.mobile_snapshot(p_company uuid default null,p_after uuid default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_company uuid;v_profile public.profiles;v_cards jsonb;v_last uuid;v_more boolean;
begin
 if not private.has_access() then raise exception 'Valide novamente seu acesso para sincronizar.' using errcode='42501';end if;
 select * into v_profile from public.profiles where id=auth.uid();v_company:=coalesce(p_company,v_profile.company_id);
 if not private.can_access_company(v_company) or not exists(select 1 from public.companies where id=v_company) then raise exception 'Empresa indisponível para este acesso.' using errcode='42501';end if;
 select coalesce(jsonb_agg(to_jsonb(page) order by id),'[]'),max(id::text)::uuid into v_cards,v_last from (
  select * from public.activities where company_id=v_company and (p_after is null or id>p_after) order by id limit 250
 ) page;
 select exists(select 1 from public.activities where company_id=v_company and id>v_last) into v_more;
 return jsonb_build_object('server_time',now(),'profile',jsonb_build_object('id',v_profile.id,'company_id',v_profile.company_id,'full_name',v_profile.full_name,'role',v_profile.role,'active',v_profile.active,'must_change_password',v_profile.must_change_password),
  'company_id',v_company,'companies',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'active',active) order by name),'[]') from public.companies where private.is_system_admin() or id=v_company),
  'profiles',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'company_id',company_id,'full_name',full_name,'role',role,'active',active,'must_change_password',must_change_password) order by full_name),'[]') from public.profiles where company_id=v_company),
  'cards',v_cards,'next',case when v_more then v_last else null end);
end;$$;
revoke all on function private.mobile_snapshot(uuid,uuid) from public,anon;
grant execute on function private.mobile_snapshot(uuid,uuid) to authenticated;
create function public.mobile_snapshot(p_company uuid default null,p_after uuid default null) returns jsonb
language sql security invoker set search_path='' as $$select private.mobile_snapshot(p_company,p_after);$$;
revoke all on function public.mobile_snapshot(uuid,uuid) from public,anon;
grant execute on function public.mobile_snapshot(uuid,uuid) to authenticated;

create function private.mobile_checklist_content(p_list jsonb) returns jsonb language sql immutable set search_path='' as $$
 select coalesce(jsonb_agg(item-'started_at'-'completed_at' order by idx),'[]') from jsonb_array_elements(p_list) with ordinality as entries(item,idx);
$$;
revoke all on function private.mobile_checklist_content(jsonb) from public,anon,authenticated;

create function private.mobile_sync_operation(p_operation jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 v_actor uuid:=auth.uid();v_id uuid;v_company uuid;v_card_id uuid;v_kind text;v_payload jsonb;v_before jsonb;
 v_old_receipt private.mobile_operation_receipts;v_previous private.mobile_operation_receipts;
 v_card public.activities;v_new public.activities;v_record public.activities;v_result jsonb;v_expected integer;
 v_patch jsonb:='{}';v_entry record;v_conflict boolean:=false;v_source_id uuid;v_checklist jsonb;v_file jsonb;v_name text;
begin
 if v_actor is null or not private.has_access() then raise exception 'Valide novamente seu acesso para sincronizar.' using errcode='42501';end if;
 if jsonb_typeof(p_operation)<>'object' or length(p_operation::text)>500000 then raise exception 'Operação móvel inválida.';end if;
 v_id:=(p_operation->>'id')::uuid;v_company:=(p_operation->>'companyId')::uuid;v_card_id:=(p_operation->>'cardId')::uuid;
 v_kind:=p_operation->>'kind';v_payload:=p_operation->'payload';v_before:=p_operation->'before';
 if v_id is null or v_card_id is null or v_company is null or v_kind is null or not (v_kind=any(array['create','update','complete','delete','checklist','comment','attachment','reopen'])) then raise exception 'Operação móvel inválida.';end if;
 if not private.can_access_company(v_company) or not exists(select 1 from public.companies where id=v_company) then raise exception 'Empresa indisponível para este acesso.' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(v_actor::text||':'||v_id::text,0));
 select * into v_old_receipt from private.mobile_operation_receipts where actor_id=v_actor and operation_id=v_id;
 if found then
  if v_old_receipt.request<>p_operation then raise exception 'O identificador já foi usado em outra operação.';end if;
  return v_old_receipt.result;
 end if;
 v_expected:=(p_operation->>'baseVersion')::integer;
 if nullif(p_operation->>'predecessorId','') is not null then
  select * into v_previous from private.mobile_operation_receipts where actor_id=v_actor and operation_id=(p_operation->>'predecessorId')::uuid;
  if not found or v_previous.company_id<>v_company then return jsonb_build_object('state','blocked','reason','A operação anterior ainda não foi confirmada.');end if;
  if v_previous.result#>>'{card,id}'<>(case when v_kind='reopen' then v_payload->>'id' else v_card_id::text end) then raise exception 'Dependência de outra atividade.';end if;
  v_expected:=(v_previous.result#>>'{card,version}')::integer;
 end if;
 if v_kind='create' then
  if exists(select 1 from public.activities where id=v_card_id) then raise exception 'Identificador da atividade indisponível.';end if;
  v_patch:=v_payload->'draft';
  if not private.can_manage() and (v_patch->>'assigneeId')::uuid<>v_actor then return jsonb_build_object('state','conflict','reason','Seu perfil só permite criar atividades atribuídas a você.','card',null);end if;
  if v_patch->>'status'='completed' then raise exception 'Use Concluir para finalizar a atividade.';end if;
  insert into public.activities(id,company_id,title,description,status,priority,assignee_id,created_by,start_date,due_date)
  values(v_card_id,v_company,v_patch->>'title',coalesce(v_patch->>'description',''),v_patch->>'status',v_patch->>'priority',(v_patch->>'assigneeId')::uuid,v_actor,(v_patch->>'startDate')::date,(v_patch->>'dueDate')::date) returning * into v_new;
 else
  v_source_id:=case when v_kind='reopen' then (v_payload->>'id')::uuid else v_card_id end;
  select * into v_card from public.activities where id=v_source_id and company_id=v_company for update;
  if not found then return jsonb_build_object('state','conflict','reason','Atividade indisponível no servidor.','card',null);end if;
  if not private.can_manage() and v_card.assignee_id<>v_actor then return jsonb_build_object('state','conflict','reason','Seu perfil atual não permite alterar esta atividade.','card',to_jsonb(v_card));end if;
  if v_card.deleted_at is not null or (v_card.status='completed' and v_kind<>'reopen') then
   return jsonb_build_object('state','conflict','reason','O card foi concluído ou excluído por outro acesso.','card',to_jsonb(v_card));
  end if;
  if v_kind='update' then
   if v_payload#>>'{draft,status}'='completed' then raise exception 'Use Concluir para finalizar a atividade.';end if;
   for v_entry in select * from (values('title','title'),('description','description'),('status','status'),('priority','priority'),('assigneeId','assignee_id'),('startDate','start_date'),('dueDate','due_date')) as fields(client_key,server_key) loop
    if v_payload->'draft'->v_entry.client_key is distinct from v_before->v_entry.client_key then
     v_patch:=v_patch||jsonb_build_object(v_entry.server_key,v_payload->'draft'->v_entry.client_key);
     if v_expected is distinct from v_card.version and to_jsonb(v_card)->v_entry.server_key is distinct from v_before->v_entry.client_key then v_conflict:=true;end if;
    end if;
   end loop;
   if not private.can_manage() and coalesce((v_patch->>'assignee_id')::uuid,v_card.assignee_id)<>v_actor then return jsonb_build_object('state','conflict','reason','Seu perfil não permite transferir esta atividade.','card',to_jsonb(v_card));end if;
  elsif v_kind='checklist' then
   if v_expected is distinct from v_card.version and private.mobile_checklist_content(v_card.checklist) is distinct from private.mobile_checklist_content(coalesce(v_before->'checklist','[]')) then v_conflict:=true;end if;
  elsif v_kind not in('comment','attachment') and v_expected is distinct from v_card.version then v_conflict:=true;
  end if;
  if v_conflict then return jsonb_build_object('state','conflict','reason','Outra pessoa alterou os mesmos dados. Revise as versões antes de continuar.','card',to_jsonb(v_card));end if;
  if v_kind='update' then
   v_record:=jsonb_populate_record(v_card,v_patch);
   update public.activities set title=v_record.title,description=v_record.description,status=v_record.status,priority=v_record.priority,assignee_id=v_record.assignee_id,start_date=v_record.start_date,due_date=v_record.due_date where id=v_card.id returning * into v_new;
  elsif v_kind='complete' then update public.activities set status='completed' where id=v_card.id returning * into v_new;
  elsif v_kind='delete' then update public.activities set deleted_at=now(),deleted_by=v_actor where id=v_card.id returning * into v_new;
  elsif v_kind='checklist' then update public.activities set checklist=v_payload->'items' where id=v_card.id returning * into v_new;
  elsif v_kind='comment' then
   select full_name into v_name from public.profiles where id=v_actor;
   update public.activities set comments=comments||jsonb_build_array(jsonb_build_object('id',v_id,'author_id',v_actor,'author',v_name,'text',v_payload->>'text','created_at',now())) where id=v_card.id returning * into v_new;
  elsif v_kind='attachment' then
   v_file:=p_operation->'file';
   if v_file is null or coalesce(v_file->>'filename','') !~ '^[0-9a-f-]{36}\.(pdf|png|jpg|jpeg|webp|gif|txt|csv|doc|docx|xls|xlsx|ppt|pptx)$'
    or split_part(v_file->>'filename','.',1) is distinct from v_id::text
    or v_file->>'path' is distinct from (v_card.id::text||'/'||(v_file->>'filename')) or coalesce((v_file->>'size')::bigint,0) not between 1 and 10485760
    or coalesce(length(v_file->>'name'),0) not between 1 and 255 or not exists(select 1 from storage.objects where bucket_id='attachments' and name=v_file->>'path') then raise exception 'O arquivo não foi enviado ou está inválido.';end if;
   update public.activities set attachments=attachments||jsonb_build_array(jsonb_build_object('id',v_id,'name',v_file->>'name','size',(v_file->>'size')::bigint,'type',v_file->>'mime','path',v_file->>'path','created_at',now())) where id=v_card.id returning * into v_new;
  elsif v_kind='reopen' then
   if v_card.status<>'completed' or coalesce(length(trim(v_payload->>'reason')),0) not between 1 and 2000 then raise exception 'Informe o motivo para reabrir uma atividade concluída.';end if;
   perform pg_advisory_xact_lock(hashtextextended(v_card.root_id::text,0));
   if exists(select 1 from public.activities where root_id=v_card.root_id and status<>'completed' and deleted_at is null) then return jsonb_build_object('state','conflict','reason','Já existe uma continuação aberta no servidor.','card',to_jsonb(v_card));end if;
   if jsonb_array_length(coalesce(p_operation#>'{after,checklist}','[]'))<>jsonb_array_length(v_card.checklist) then raise exception 'Confira as subtarefas da continuação.';end if;
   select coalesce(jsonb_agg(item||jsonb_build_object('id',p_operation#>>array['after','checklist',(idx-1)::text,'id'],'done',false,'started',false,'started_at',null,'completed_at',null) order by idx),'[]') into v_checklist from jsonb_array_elements(v_card.checklist) with ordinality as entries(item,idx);
   insert into public.activities(id,company_id,root_id,parent_id,title,description,status,priority,assignee_id,created_by,start_date,due_date,position,checklist,attachments,reopen_reason)
   values(v_card_id,v_company,v_card.root_id,v_card.id,v_card.title,v_card.description,'pending',v_card.priority,v_card.assignee_id,v_actor,v_card.start_date,v_card.due_date,extract(epoch from now())*1000,v_checklist,v_card.attachments,trim(v_payload->>'reason')) returning * into v_new;
  end if;
 end if;
 v_result:=jsonb_build_object('state','accepted','card',to_jsonb(v_new));
 insert into private.mobile_operation_receipts(actor_id,operation_id,company_id,request,result) values(v_actor,v_id,v_company,p_operation,v_result);
 return v_result;
end;$$;
revoke all on function private.mobile_sync_operation(jsonb) from public,anon;
grant execute on function private.mobile_sync_operation(jsonb) to authenticated;
create function public.mobile_sync_operation(p_operation jsonb) returns jsonb language sql security invoker set search_path='' as $$select private.mobile_sync_operation(p_operation);$$;
revoke all on function public.mobile_sync_operation(jsonb) from public,anon;
grant execute on function public.mobile_sync_operation(jsonb) to authenticated;
