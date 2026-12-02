export type Status='pending'|'in_progress'|'third_party'|'testing'|'completed';
export type Priority='low'|'medium'|'high'|'urgent';
export const stages=[{id:'pending',label:'A FAZER'},{id:'in_progress',label:'EM DESENVOLVIMENTO'},{id:'third_party',label:'AGUARDANDO'},{id:'testing',label:'EM TESTE'}] as const;
export const priorityLabels:Record<Priority,string>={low:'Baixa',medium:'Média',high:'Alta',urgent:'Urgente'};
export interface Subtask {id:string;text:string;done:boolean;started?:boolean;block_next?:boolean;start_date?:string;due_date?:string;started_at?:string|null;completed_at?:string|null}
export interface LocalAttachment {id:string;name:string;uri:string;size:number;mime:string;createdAt:string;remotePath?:string}
export interface Activity {id:string;code:string;companyId:string;rootId:string;parentId:string|null;reopenReason?:string;title:string;description:string;status:Status;priority:Priority;assigneeId:string;startDate:string;dueDate:string;checklist:Subtask[];comments:{id:string;text:string;createdAt:string;author?:string}[];attachments:LocalAttachment[];createdAt:string;updatedAt:string;serverVersion:number|null;deletedAt?:string}
export type CardDraft=Pick<Activity,'title'|'description'|'priority'|'assigneeId'|'startDate'|'dueDate'>&{status:Exclude<Status,'completed'>};
export type Command={kind:'create';draft:CardDraft}|{kind:'update';id:string;draft:CardDraft}|{kind:'complete'|'delete';id:string}|{kind:'checklist';id:string;items:Subtask[]}|{kind:'comment';id:string;text:string}|{kind:'attachment';id:string;attachment:LocalAttachment}|{kind:'reopen';id:string;reason:string};
export interface Person {id:string;name:string;companyId?:string;role?:'system_admin'|'admin'|'manager'|'technician';active?:boolean;mustChangePassword?:boolean}
export interface Company {id:string;name:string;active:boolean}
export interface PendingOperation {id:string;cardId:string;accountId:string;companyId:string;kind:Command['kind'];payload:Command;baseVersion:number|null;predecessorId:string|null;createdAt:string;before?:Activity|null;after?:Activity}
export interface SyncConflict {id:string;operationId:string;cardId:string;reason:string;localCard:Activity;serverCard:Activity|null;createdAt:string;resolvedAt?:string;preservedOperations?:PendingOperation[];preservedCards?:Activity[]}
export interface AuditEntry {id:string;actor_name:string;action:string;details?:string;created_at:string}
export interface Workspace {schema:1;mode:'demo'|'live';accountId:string;companyId:string;lastValidatedAt:string;lastSavedAt:string;theme:'light'|'dark';cards:Activity[];outbox:PendingOperation[];profile?:Person;people?:Person[];companies?:Company[];conflicts?:SyncConflict[];lastSyncedAt?:string;accessBlocked?:string;wifiOnlyUploads?:boolean;audit?:Record<string,AuditEntry[]>}
export const people:Person[]=[{id:'demo-alex',name:'Alex Oliveira'},{id:'demo-marina',name:'Marina Costa'},{id:'demo-rafael',name:'Rafael Lima'}];
export const DAY=24*60*60*1000;
export function offlineAllowed(lastValidatedAt:string,now=Date.now()){const elapsed=now-Date.parse(lastValidatedAt);return Number.isFinite(elapsed)&&elapsed>=0&&elapsed<DAY;}
export function validDate(value:string){return /^\d{4}-\d{2}-\d{2}$/.test(value)&&!Number.isNaN(Date.parse(value+'T12:00:00Z'))&&new Date(value+'T12:00:00Z').toISOString().slice(0,10)===value;}
export const dateLabel=(value:string)=>validDate(value)?value.split('-').reverse().join('/'):'Sem data';
export function validateDraft(d:CardDraft,members:Person[]=people){if(!d.title.trim()||d.title.trim().length>180)throw new Error('Informe um título de até 180 caracteres.');if(!members.some(p=>p.id===d.assigneeId&&p.active!==false&&!p.mustChangePassword))throw new Error('Selecione um responsável ativo e com acesso liberado.');if(!stages.some(s=>s.id===d.status))throw new Error('Selecione uma etapa válida.');if(!(d.priority in priorityLabels))throw new Error('Selecione uma prioridade válida.');if(!validDate(d.startDate)||!validDate(d.dueDate)||d.dueDate<d.startDate)throw new Error('Informe datas válidas; o término deve ser igual ou posterior ao início.');}
export const blocked=(items:Subtask[],index:number)=>index>0&&!!items[index-1].block_next&&!items[index-1].done;
export function normalizeChecklist(items:Subtask[],old:Subtask[],now:string){
 if(items.length>200)throw new Error('Limite de 200 subtarefas.');const ids=new Set<string>();
 return items.map((item,index)=>{if(!item.id||ids.has(item.id)||!item.text.trim()||item.text.trim().length>500)throw new Error('Confira o nome e os identificadores das subtarefas.');ids.add(item.id);if((item.start_date&&!validDate(item.start_date))||(item.due_date&&!validDate(item.due_date))||(item.start_date&&item.due_date&&item.due_date<item.start_date))throw new Error('Confira as datas da subtarefa.');const active=!!(item.started||item.done),previous=items[index-1],oldItem=old.find(x=>x.id===item.id),oldPrevious=old.find(x=>x.id===previous?.id),wasActive=!!(oldItem?.started||oldItem?.done);if(active&&previous?.block_next&&(!previous.done||(!wasActive&&!oldPrevious?.done)))throw new Error('Conclua a subtarefa anterior antes de iniciar a próxima. Para reabrir a anterior, retorne a próxima para A fazer.');return {...item,text:item.text.trim(),started:active,block_next:!!item.block_next,start_date:item.start_date??'',due_date:item.due_date??'',started_at:active?(wasActive?oldItem?.started_at??null:now):null,completed_at:item.done?(oldItem?.done?oldItem.completed_at??null:now):null};});
}
export function seedWorkspace(now=new Date().toISOString()):Workspace{
 const day=now.slice(0,10),future=new Date(Date.parse(now)+3*DAY).toISOString().slice(0,10);
 const cards:Activity[]=[['demo-1','Preparar notebooks da equipe','pending','high'],['demo-2','Revisar conexão da filial','in_progress','urgent'],['demo-3','Acompanhar entrega do equipamento','third_party','medium'],['demo-4','Validar atualização do sistema','testing','medium']].map(([id,title,status,priority],index)=>({id,rootId:id,parentId:null,companyId:'demo-company',code:`DEMO-${String(index+1).padStart(3,'0')}`,title,description:'Atividade fictícia para conhecer o Flow no celular. Todas as alterações desta versão ficam apenas neste dispositivo.',status:status as Status,priority:priority as Priority,assigneeId:index%2?'demo-rafael':'demo-alex',startDate:day,dueDate:future,checklist:index===0?[{id:'demo-sub-a',text:'Preparar o ambiente',done:false,block_next:true,start_date:day,due_date:future},{id:'demo-sub-b',text:'Validar a entrega',done:false,start_date:day,due_date:future}]:[],comments:[],attachments:[],createdAt:now,updatedAt:now,serverVersion:null}));
 return {schema:1,mode:'demo',accountId:'demo-alex',companyId:'demo-company',lastValidatedAt:now,lastSavedAt:now,theme:'light',cards,outbox:[]};
}
export function applyCommand(state:Workspace,command:Command,now:string,id:()=>string):Workspace{
 if(state.accessBlocked)throw new Error(state.accessBlocked);
 if(!offlineAllowed(state.lastValidatedAt,Date.parse(now)))throw new Error('As 24 horas sem validação terminaram. Seus dados foram preservados. Conecte e valide o acesso para continuar.');
 if(state.mode==='live'&&(!state.profile||state.profile.active===false||state.profile.mustChangePassword))throw new Error('Valide seu acesso antes de continuar.');
 let cardId=command.kind==='create'?id():command.id;
 const original=state.cards.find(c=>c.id===cardId);
 if(command.kind!=='create'&&(!original||original.companyId!==state.companyId||original.deletedAt))throw new Error('Atividade indisponível neste ambiente.');
 if(original?.status==='completed'&&command.kind!=='reopen')throw new Error('Atividade concluída é somente para consulta.');
 if(state.mode==='live'&&state.profile?.role==='technician'&&(original?original.assigneeId!==state.accountId:command.kind==='create'&&command.draft.assigneeId!==state.accountId))throw new Error('Você só pode alterar atividades atribuídas a você.');
 if((state.conflicts??[]).some(c=>!c.resolvedAt&&c.cardId===(command.kind==='reopen'?original?.id:cardId)))throw new Error('Resolva o conflito desta atividade antes de criar novas alterações.');
 let cards=[...state.cards];
 if(command.kind==='create'){
  validateDraft(command.draft,state.people??people);cards.push({id:cardId,code:'LOCAL-'+cardId.slice(0,6).toUpperCase(),rootId:cardId,parentId:null,companyId:state.companyId,...command.draft,title:command.draft.title.trim(),checklist:[],comments:[],attachments:[],createdAt:now,updatedAt:now,serverVersion:null});
 }else if(command.kind==='reopen'){
  if(original!.status!=='completed'||!command.reason.trim())throw new Error('Informe o motivo para reabrir uma atividade concluída.');
  if(cards.some(c=>c.rootId===original!.rootId&&c.status!=='completed'&&!c.deletedAt))throw new Error('Já existe uma continuação aberta desta atividade.');
  cardId=id();cards.push({...original!,id:cardId,code:'LOCAL-'+cardId.slice(0,6).toUpperCase(),parentId:original!.id,reopenReason:command.reason.trim(),status:'pending',serverVersion:null,createdAt:now,updatedAt:now,comments:[],checklist:original!.checklist.map(item=>({...item,id:id(),done:false,started:false,started_at:null,completed_at:null}))});
 }else{
  cards=cards.map(card=>{if(card.id!==cardId)return card;const next={...card,updatedAt:now};switch(command.kind){case 'update':validateDraft(command.draft,state.people??people);if(state.mode==='live'&&state.profile?.role==='technician'&&command.draft.assigneeId!==state.accountId)throw new Error('Você não pode transferir esta atividade.');return {...next,...command.draft,title:command.draft.title.trim()};case 'complete':return {...next,status:'completed' as const};case 'delete':return {...next,deletedAt:now};case 'checklist':return {...next,checklist:normalizeChecklist(command.items,card.checklist,now)};case 'comment':if(!command.text.trim()||command.text.length>5000)throw new Error('Escreva um comentário de até 5.000 caracteres.');return {...next,comments:[...card.comments,{id:id(),text:command.text.trim(),createdAt:now,author:state.profile?.name??'Alex Oliveira'}]};case 'attachment':if(command.attachment.size>10*1024*1024||command.attachment.size<1)throw new Error('O arquivo deve ter entre 1 byte e 10 MB.');return {...next,attachments:[...card.attachments,command.attachment]};}});
 }
 const predecessor=state.outbox.filter(op=>op.cardId===(command.kind==='reopen'?original!.id:cardId)).at(-1);
 return {...state,cards,lastSavedAt:now,outbox:[...state.outbox,{id:id(),cardId,accountId:state.accountId,companyId:state.companyId,kind:command.kind,payload:command,baseVersion:command.kind==='create'?null:original?.serverVersion??null,predecessorId:predecessor?.id??null,createdAt:now,before:original??null,after:cards.find(card=>card.id===cardId)}]};
}
