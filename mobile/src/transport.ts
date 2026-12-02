import {AccessDenied,api,ensureSession,markValidated} from './auth';
import {uploadBytes} from './files';
import type {Activity,PendingOperation,Person,Workspace} from './model';
import type {Snapshot,SyncResult,SyncTransport} from './sync';
type Row=Record<string,unknown>;
const string=(value:unknown)=>typeof value==='string'?value:'';
const array=(value:unknown):Row[]=>Array.isArray(value)?value:[];
export function serverCard(row:Row):Activity{return {id:string(row.id),code:string(row.code),companyId:string(row.company_id),rootId:string(row.root_id),parentId:string(row.parent_id)||null,reopenReason:string(row.reopen_reason)||undefined,title:string(row.title),description:string(row.description),status:row.status as Activity['status'],priority:row.priority as Activity['priority'],assigneeId:string(row.assignee_id),startDate:string(row.start_date),dueDate:string(row.due_date),checklist:(row.checklist??[]) as Activity['checklist'],comments:array(row.comments).map(item=>({id:string(item.id),text:string(item.text),author:string(item.author),createdAt:string(item.created_at)})),attachments:array(row.attachments).map(item=>({id:string(item.id),name:string(item.name),uri:'',size:Number(item.size),mime:string(item.type),remotePath:string(item.path),createdAt:string(item.created_at)})),createdAt:string(row.created_at),updatedAt:string(row.updated_at),serverVersion:Number(row.version),deletedAt:string(row.deleted_at)||undefined};}
const person=(row:Row):Person=>({id:string(row.id),name:string(row.full_name),companyId:string(row.company_id),role:row.role as Person['role'],active:row.active===true,mustChangePassword:row.must_change_password===true});
function rpcError(error:{code?:string;message?:string}):never{if(error.code==='42501')throw new AccessDenied(error.message??'Valide seu acesso novamente.');throw new Error(error.message??'Não foi possível comunicar com o servidor.');}
export async function fetchSnapshot(accountId:string,companyId:string):Promise<Snapshot>{
 await ensureSession(accountId);let after:string|null=null,first:Row|null=null;const cards:Activity[]=[];
 for(let page=0;page<1000;page++){const result=await api().rpc('mobile_snapshot',{p_company:companyId,p_after:after});if(result.error)rpcError(result.error);const data=result.data as Row;if(!data||string((data.profile as Row)?.id)!==accountId||string(data.company_id)!==companyId)throw new AccessDenied('Resposta de outra conta ou empresa.');first??=data;cards.push(...array(data.cards).map(serverCard));after=string(data.next)||null;if(!after)break;if(page===999)throw new Error('A carga inicial precisa de paginação adicional. Nenhuma alteração pendente foi removida.');}
 if(!first)throw new Error('Não foi possível carregar a empresa.');const validatedAt=await markValidated(accountId,companyId);
 return {accountId,companyId,profile:person(first.profile as Row),people:array(first.profiles).map(person),companies:array(first.companies).map(row=>({id:string(row.id),name:string(row.name),active:row.active===true})),cards,validatedAt};
}
function requestFor(op:PendingOperation){
 const before=op.before?{title:op.before.title,description:op.before.description,status:op.before.status,priority:op.before.priority,assigneeId:op.before.assigneeId,startDate:op.before.startDate,dueDate:op.before.dueDate,checklist:op.before.checklist}:null;
 const payload=op.payload.kind==='attachment'?{kind:'attachment',id:op.payload.id}:op.payload;
 const request:Row={id:op.id,companyId:op.companyId,cardId:op.cardId,kind:op.kind,baseVersion:op.baseVersion,predecessorId:op.predecessorId,payload,before};
 if(op.kind==='reopen')request.after={checklist:op.after?.checklist.map(item=>({id:item.id}))??[]};
 if(op.payload.kind==='attachment'){const file=op.payload.attachment,extension=file.name.split('.').pop()!.toLowerCase(),filename=op.id+'.'+extension;request.file={filename,path:op.cardId+'/'+filename,id:op.id,name:file.name,size:file.size,mime:file.mime};}
 return request;
}
export function liveTransport(accountId:string,allowAttachments=true):SyncTransport{return {snapshot:companyId=>fetchSnapshot(accountId,companyId),send:async op=>{
 if(op.payload.kind==='attachment'&&!allowAttachments)return {state:'deferred',reason:'Anexo aguardando Wi-Fi.'};
 if(op.accountId!==accountId)throw new AccessDenied('Fila de outra conta.');await ensureSession(accountId);
 const request=requestFor(op);
 if(op.payload.kind==='attachment'){
  const {data:existing,error:lookup}=await api().from('activities').select('status,deleted_at').eq('id',op.cardId).single();
  if(lookup)rpcError(lookup);if(existing.status==='completed'||existing.deleted_at){const result=await api().rpc('mobile_sync_operation',{p_operation:request});if(result.error)rpcError(result.error);return decode(result.data);}
  const file=request.file as Row,bytes=await uploadBytes(op.payload.attachment.uri);const result=await api().storage.from('attachments').upload(string(file.path),bytes,{contentType:string(file.mime),upsert:false});
  if(result.error&&!['409','Duplicate'].includes(String((result.error as {statusCode?:string;error?:string}).statusCode??(result.error as {error?:string}).error))){const probe=await api().rpc('mobile_sync_operation',{p_operation:request});if(!probe.error)return decode(probe.data);if(probe.error.code==='42501')rpcError(probe.error);throw new Error('Não foi possível enviar o arquivo. O original continua no aparelho.');}
 }
 const result=await api().rpc('mobile_sync_operation',{p_operation:request});if(result.error){if(['P0001','22023','23514','23502','23505'].includes(result.error.code)){const current=await api().from('activities').select('*').eq('id',op.kind==='reopen'&&op.payload.kind==='reopen'?op.payload.id:op.cardId).eq('company_id',op.companyId).maybeSingle();return {state:'conflict',reason:result.error.message,card:current.data?serverCard(current.data):null};}rpcError(result.error);}return decode(result.data);
}};}
function decode(value:unknown):SyncResult{const result=value as Row;if(result?.state==='accepted'&&result.card)return {state:'accepted',card:serverCard(result.card as Row)};if(result?.state==='conflict'||result?.state==='blocked')return {state:result.state,reason:string(result.reason),card:result.card?serverCard(result.card as Row):null};throw new Error('Resposta de sincronização inválida.');}
export function workspaceFrom(snapshot:Snapshot):Workspace{return {schema:1,mode:'live',accountId:snapshot.accountId,companyId:snapshot.companyId,lastValidatedAt:snapshot.validatedAt,lastSavedAt:snapshot.validatedAt,theme:'light',cards:snapshot.cards,outbox:[],conflicts:[],profile:snapshot.profile,people:snapshot.people,companies:snapshot.companies,lastSyncedAt:snapshot.validatedAt};}
