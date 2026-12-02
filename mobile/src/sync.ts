import type {Activity,Company,PendingOperation,Person,SyncConflict,Workspace} from './model';
export interface Snapshot {accountId:string;companyId:string;profile:Person;people:Person[];companies:Company[];cards:Activity[];validatedAt:string}
export type SyncResult={state:'deferred';reason:string}|{state:'accepted';card:Activity}|{state:'conflict'|'blocked';reason:string;card?:Activity|null};
export interface SyncTransport {snapshot:(companyId:string)=>Promise<Snapshot>;send:(operation:PendingOperation)=>Promise<SyncResult>}
export function mergeSnapshot(state:Workspace,snapshot:Snapshot):Workspace{
 if(snapshot.accountId!==state.accountId||snapshot.companyId!==state.companyId)throw new Error('Resposta de outra conta ou empresa. Nenhum registro foi alterado.');
 const pending=new Set(state.outbox.flatMap(op=>[op.cardId,...(op.kind==='reopen'&&op.payload.kind==='reopen'?[op.payload.id]:[])]));
 const cards=[...snapshot.cards.filter(card=>!pending.has(card.id)).map(card=>preserveFiles(card,state.cards.find(local=>local.id===card.id))),...state.cards.filter(card=>pending.has(card.id))];
 return {...state,cards,profile:snapshot.profile,people:snapshot.people,companies:snapshot.companies,lastValidatedAt:snapshot.validatedAt,accessBlocked:undefined};
}
export function addConflict(state:Workspace,op:PendingOperation,reason:string,serverCard:Activity|null,now:string):Workspace{
 if(state.conflicts?.some(c=>!c.resolvedAt&&c.operationId===op.id))return state;
 const localCard=state.cards.find(card=>card.id===op.cardId)??op.after;if(!localCard)throw new Error('A versão local não está disponível para revisão.');
 const conflict:SyncConflict={id:op.id,operationId:op.id,cardId:op.cardId,reason,serverCard,localCard,createdAt:now};return {...state,conflicts:[...(state.conflicts??[]),conflict]};
}
export async function synchronize(initial:Workspace,transport:SyncTransport,save:(state:Workspace)=>Promise<void>,now=()=>new Date().toISOString()):Promise<Workspace>{
 if(initial.mode!=='live')throw new Error('A demonstração não envia registros ao servidor.');
 let state=mergeSnapshot(initial,await transport.snapshot(initial.companyId));await save(state);
 const blockedCards=new Set(state.conflicts?.filter(c=>!c.resolvedAt).map(c=>c.cardId)??[]),blockedOperations=new Set<string>();
 for(const operation of [...state.outbox]){
  if(operation.accountId!==state.accountId||operation.companyId!==state.companyId)throw new Error('Fila de outra conta ou empresa.');
  if(blockedCards.has(operation.cardId)||(operation.predecessorId&&blockedOperations.has(operation.predecessorId))){blockedOperations.add(operation.id);continue;}
  const result=await transport.send(operation);
  if(result.state==='deferred'){blockedOperations.add(operation.id);continue;}
  if(result.state==='accepted'){
   const outbox=state.outbox.filter(op=>op.id!==operation.id),later=outbox.some(op=>op.cardId===operation.cardId);
   state={...state,outbox,cards:state.cards.map(card=>{if(card.id!==operation.cardId)return card;let local=card;if(operation.payload.kind==='attachment'){const file=operation.payload.attachment;const remote=result.card.attachments.find(item=>item.id===operation.id);if(remote)local={...card,attachments:card.attachments.map(item=>item.id===file.id?{...remote,uri:file.uri}:item)};}return later?{...local,code:result.card.code,serverVersion:result.card.serverVersion}:preserveFiles(result.card,local);})};
   await save(state);
  }else{
   state=addConflict(state,operation,result.reason,result.card??null,now());blockedCards.add(operation.cardId);blockedOperations.add(operation.id);await save(state);
  }
 }
 state=mergeSnapshot(state,await transport.snapshot(state.companyId));state={...state,lastSyncedAt:now(),lastSavedAt:now()};await save(state);return state;
}
export function preserveFiles(remote:Activity,local?:Activity):Activity{return {...remote,attachments:remote.attachments.map(file=>{const old=local?.attachments.find(x=>x.id===file.id||x.remotePath===file.remotePath);return {...file,uri:old?.uri??file.uri};})};}
export function resolveWithServer(state:Workspace,conflictId:string,now:string):Workspace{
 const conflict=state.conflicts?.find(c=>c.id===conflictId&&!c.resolvedAt);if(!conflict)throw new Error('Conflito indisponível.');
 const cancelled=new Set(state.outbox.filter(op=>op.cardId===conflict.cardId).map(op=>op.id));
 let changed=true;while(changed){changed=false;for(const op of state.outbox)if(op.predecessorId&&cancelled.has(op.predecessorId)&&!cancelled.has(op.id)){cancelled.add(op.id);changed=true;}}
 const operations=state.outbox.filter(op=>cancelled.has(op.id)),cardIds=new Set(operations.map(op=>op.cardId));
 const cards=state.cards.filter(card=>!cardIds.has(card.id)&&card.id!==conflict.serverCard?.id);if(conflict.serverCard)cards.push(conflict.serverCard);
 // Other cards affected by the cancellation (e.g. a continuation) stay recoverable in this archive.
 return {...state,cards,outbox:state.outbox.filter(op=>!cancelled.has(op.id)),conflicts:state.conflicts?.map(c=>c.id===conflictId?{...c,resolvedAt:now,preservedOperations:operations,preservedCards:state.cards.filter(card=>cardIds.has(card.id))}:c),lastSavedAt:now};
}
