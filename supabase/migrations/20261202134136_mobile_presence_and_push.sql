-- Authenticated, expiring card presence; names and timestamps come from the server.
create table private.card_presence(instance_id uuid primary key,actor_id uuid not null references public.profiles(id),company_id uuid not null references public.companies(id),activity_id uuid not null references public.activities(id),mode text not null check(mode in('viewing','editing')),seen_at timestamptz not null default now());
alter table private.card_presence enable row level security;
revoke all on private.card_presence from public,anon,authenticated;
create index card_presence_expiry on private.card_presence(seen_at);
create index card_presence_card on private.card_presence(activity_id,seen_at);
create function private.card_presence(p_activity uuid,p_instance uuid,p_mode text default 'viewing') returns jsonb language plpgsql security definer set search_path='' as $$
declare c public.activities;
begin
 if not private.has_access() then raise exception 'Valide seu acesso.' using errcode='42501';end if;
 select * into c from public.activities where id=p_activity and deleted_at is null;
 if not found or not private.can_access_company(c.company_id) then raise exception 'Atividade indisponível.' using errcode='42501';end if;
 if p_instance is null or p_mode is null or p_mode not in('viewing','editing','leave') then raise exception 'Presença inválida.';end if;
 delete from private.card_presence where seen_at<now()-interval '90 seconds';
 if p_mode='leave' then delete from private.card_presence where instance_id=p_instance and actor_id=auth.uid();return '[]'::jsonb;end if;
 if exists(select 1 from private.card_presence where instance_id=p_instance and actor_id<>auth.uid()) then raise exception 'Instância indisponível.' using errcode='42501';end if;
 insert into private.card_presence(instance_id,actor_id,company_id,activity_id,mode) values(p_instance,auth.uid(),c.company_id,c.id,p_mode)
 on conflict(instance_id) do update set company_id=excluded.company_id,activity_id=excluded.activity_id,mode=excluded.mode,seen_at=now();
 return (select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'name',p.full_name,'mode',r.mode,'seen_at',r.seen_at) order by p.full_name),'[]') from private.card_presence r join public.profiles p on p.id=r.actor_id where r.activity_id=c.id and r.company_id=c.company_id and r.instance_id<>p_instance and r.seen_at>now()-interval '60 seconds' and p.active and not p.must_change_password);
end;$$;
revoke all on function private.card_presence(uuid,uuid,text) from public,anon;
grant execute on function private.card_presence(uuid,uuid,text) to authenticated;
create function public.card_presence(p_activity uuid,p_instance uuid,p_mode text default 'viewing') returns jsonb language sql security invoker set search_path='' as $$select private.card_presence(p_activity,p_instance,p_mode);$$;
revoke all on function public.card_presence(uuid,uuid,text) from public,anon;
grant execute on function public.card_presence(uuid,uuid,text) to authenticated;

-- Opt-in devices and delivery queue are never directly exposed to clients.
create table private.push_devices(id uuid primary key,user_id uuid not null references public.profiles(id),token text not null unique,platform text not null check(platform in('android','ios')),enabled boolean not null default true,updated_at timestamptz not null default now());
create table private.push_jobs(id uuid primary key default gen_random_uuid(),device_id uuid not null references private.push_devices(id),user_id uuid not null references public.profiles(id),company_id uuid not null references public.companies(id),activity_id uuid not null references public.activities(id),kind text not null,dedup_key text not null unique,due_date date,created_at timestamptz not null default now(),send_at timestamptz not null default now(),state text not null default 'scheduled' check(state in('scheduled','sending','accepted','delivered','failed','cancelled')),attempts integer not null default 0,claim_token uuid,receipt text,receipt_checked boolean not null default false);
alter table private.push_devices enable row level security;alter table private.push_jobs enable row level security;
revoke all on private.push_devices,private.push_jobs from public,anon,authenticated;
create index push_jobs_due on private.push_jobs(send_at) where state in('scheduled','sending','accepted');
create index push_jobs_device on private.push_jobs(device_id);
create function private.mobile_push_device(p_device uuid,p_token text default null,p_platform text default null,p_enabled boolean default true) returns void language plpgsql security definer set search_path='' as $$
begin
 if not private.has_access() then raise exception 'Valide seu acesso.' using errcode='42501';end if;
 if p_device is null or p_enabled is null then raise exception 'Dispositivo inválido.';end if;
 if not p_enabled then update private.push_devices set enabled=false,updated_at=now() where id=p_device and user_id=auth.uid();return;end if;
 if p_token is null or length(p_token)>255 or p_token !~ '^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]+\]$' or p_platform is null or p_platform not in('android','ios') then raise exception 'Token de notificação inválido.';end if;
 if exists(select 1 from private.push_devices where id=p_device and user_id<>auth.uid()) then raise exception 'Dispositivo de outra conta.' using errcode='42501';end if;
 -- A new account taking over the same installation must register its own random ID.
 delete from private.push_devices d where d.token=p_token and d.id<>p_device and not exists(select 1 from private.push_jobs j where j.device_id=d.id);
 update private.push_devices set enabled=false,token='retired:'||id::text where token=p_token and id<>p_device;
 insert into private.push_devices(id,user_id,token,platform) values(p_device,auth.uid(),p_token,p_platform) on conflict(id) do update set token=excluded.token,platform=excluded.platform,enabled=true,updated_at=now();
end;$$;
revoke all on function private.mobile_push_device(uuid,text,text,boolean) from public,anon;
grant execute on function private.mobile_push_device(uuid,text,text,boolean) to authenticated;
create function public.mobile_push_device(p_device uuid,p_token text default null,p_platform text default null,p_enabled boolean default true) returns void language sql security invoker set search_path='' as $$select private.mobile_push_device(p_device,p_token,p_platform,p_enabled);$$;
revoke all on function public.mobile_push_device(uuid,text,text,boolean) from public,anon;
grant execute on function public.mobile_push_device(uuid,text,text,boolean) to authenticated;

create function private.queue_mobile_assignment() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' and new.assignee_id is not distinct from old.assignee_id then return new;end if;
 if new.status='completed' or new.deleted_at is not null then return new;end if;
 insert into private.push_jobs(device_id,user_id,company_id,activity_id,kind,dedup_key)
 select d.id,new.assignee_id,new.company_id,new.id,'assigned','assigned:'||new.id||':'||new.version||':'||d.id from private.push_devices d join public.profiles p on p.id=d.user_id join public.companies c on c.id=new.company_id where d.enabled and p.id=new.assignee_id and p.company_id=new.company_id and p.active and not p.must_change_password and c.active on conflict(dedup_key) do nothing;return new;
end;$$;
revoke all on function private.queue_mobile_assignment() from public,anon,authenticated;
create trigger queue_mobile_assignment after insert or update of assignee_id on public.activities for each row execute function private.queue_mobile_assignment();

create function public.claim_mobile_push() returns jsonb language plpgsql security invoker set search_path='' as $$
declare v_result jsonb;
begin
 with eligible as(
 select a.*,d.id as device_id,(now() at time zone c.notification_timezone)::date as day from public.activities a join public.companies c on c.id=a.company_id join public.profiles p on p.id=a.assignee_id and p.company_id=c.id join private.push_devices d on d.user_id=p.id and d.enabled
 where c.active and p.active and not p.must_change_password and a.deleted_at is null and a.status<>'completed' and extract(isodow from now() at time zone c.notification_timezone)<=5 and extract(hour from now() at time zone c.notification_timezone)>=c.notification_hour and extract(hour from now() at time zone c.notification_timezone)<18
 ), notices as(select *,case when day=private.activity_workday(due_date-1,-1) then 'due_soon' when day=private.activity_workday(due_date+1,1) then 'overdue' else 'overdue_digest' end as kind from eligible where day=private.activity_workday(due_date-1,-1) or day>=private.activity_workday(due_date+1,1))
 insert into private.push_jobs(device_id,user_id,company_id,activity_id,kind,dedup_key,due_date)
 select distinct on (device_id,kind,case when kind='overdue_digest' then day::text else id::text end) device_id,assignee_id,company_id,id,kind,kind||':'||device_id||':'||case when kind='overdue_digest' then day::text else id||':'||due_date::text end,due_date from notices order by device_id,kind,case when kind='overdue_digest' then day::text else id::text end,id on conflict(dedup_key) do nothing;
 update private.push_jobs set state='cancelled' where state in('scheduled','sending') and (created_at<now()-interval '22 hours' or not exists(select 1 from private.push_devices d join public.profiles p on p.id=d.user_id join public.companies c on c.id=private.push_jobs.company_id join public.activities a on a.id=private.push_jobs.activity_id where d.id=private.push_jobs.device_id and d.enabled and d.user_id=private.push_jobs.user_id and p.active and not p.must_change_password and p.company_id=c.id and c.active and a.assignee_id=p.id and a.company_id=c.id and a.status<>'completed' and a.deleted_at is null and (private.push_jobs.due_date is null or a.due_date=private.push_jobs.due_date)));
 with claimed as(update private.push_jobs set state='sending',attempts=attempts+1,claim_token=gen_random_uuid(),send_at=now()+interval '2 minutes' where id in(select id from private.push_jobs where state in('scheduled','sending') and send_at<=now() and attempts<5 order by created_at limit 5 for update skip locked) returning *) select coalesce(jsonb_agg(jsonb_build_object('id',j.id,'claim',j.claim_token,'token',d.token,'accountId',j.user_id,'companyId',j.company_id,'cardId',j.activity_id)),'[]') into v_result from claimed j join private.push_devices d on d.id=j.device_id;
 return v_result;
end;$$;
create function public.finish_mobile_push(p_id uuid,p_claim uuid,p_result text,p_receipt text default null) returns void language plpgsql security invoker set search_path='' as $$
declare j private.push_jobs;
begin
 select * into j from private.push_jobs where id=p_id and state='sending' and claim_token=p_claim for update;
 if not found then return;end if;
 if p_result='device_removed' then update private.push_devices set enabled=false where id=j.device_id and updated_at<=j.created_at;end if;
 update private.push_jobs set state=case when p_result='accepted' and p_receipt is not null then 'accepted' when p_result in('cancelled','device_removed') then 'cancelled' when attempts>=5 then 'failed' else 'scheduled' end,receipt=p_receipt,claim_token=null,send_at=now()+interval '15 minutes' where id=p_id;
end;
$$;
create function public.mobile_push_receipts() returns jsonb language sql security invoker set search_path='' as $$select coalesce(jsonb_agg(jsonb_build_object('id',id,'receipt',receipt)),'[]') from (select id,receipt from private.push_jobs where state='accepted' and not receipt_checked and send_at<=now() order by send_at limit 100) j;$$;
create function public.finish_mobile_push_receipt(p_id uuid,p_status text) returns void language plpgsql security invoker set search_path='' as $$
declare j private.push_jobs;
begin
 select * into j from private.push_jobs where id=p_id and state='accepted' for update;if not found then return;end if;
 if p_status='DeviceNotRegistered' then update private.push_devices set enabled=false where id=j.device_id and updated_at<=j.created_at;end if;
 if p_status in('ok','DeviceNotRegistered','error') then update private.push_jobs set receipt_checked=true,state=case when p_status='ok' then 'delivered' else 'failed' end where id=p_id;
 elsif j.created_at<now()-interval '24 hours' then update private.push_jobs set receipt_checked=true,state='failed' where id=p_id;else update private.push_jobs set send_at=now()+interval '15 minutes' where id=p_id;end if;
end;$$;
revoke all on function public.claim_mobile_push(),public.finish_mobile_push(uuid,uuid,text,text),public.mobile_push_receipts(),public.finish_mobile_push_receipt(uuid,text) from public,anon,authenticated;
grant execute on function public.claim_mobile_push(),public.finish_mobile_push(uuid,uuid,text,text),public.mobile_push_receipts(),public.finish_mobile_push_receipt(uuid,text) to service_role;
grant all on private.push_jobs,private.push_devices to service_role;

grant execute on function private.activity_workday(date,integer) to service_role;
