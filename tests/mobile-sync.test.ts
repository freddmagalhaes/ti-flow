import {describe,it,expect} from 'vitest';
import {applyCommand,people,seedWorkspace} from '../mobile/src/model';
import type {Activity,Workspace} from '../mobile/src/model';
import {mergeSnapshot,resolveWithServer,synchronize} from '../mobile/src/sync';
import type {Snapshot,SyncTransport} from '../mobile/src/sync';
import {offlineLeaseAllowed} from '../mobile/src/session-policy';
const now='2026-12-01T13:00:00Z';let counter=0;const id=()=>`sync-${++counter}`;
const initial=():Workspace=>({...seedWorkspace(now),mode:'live',profile:{...people[0],role:'admin',active:true,companyId:'demo-company'},people,conflicts:[],cards:seedWorkspace(now).cards.map(card=>({...card,serverVersion:1}))});
const snapshot=(state:Workspace,cards=state.cards):Snapshot=>({accountId:state.accountId,companyId:state.companyId,profile:state.profile!,people,companies:[],cards,validatedAt:now});
describe('Mobile synchronization recovery',()=>{
 it('defers Wi-Fi-only attachments and their successors without blocking other cards',async()=>{
  const base=initial();let state=applyCommand(base,{kind:'attachment',id:'demo-1',attachment:{id:'photo',name:'a.jpg',uri:'file://a.jpg',mime:'image/jpeg',size:100,createdAt:now}},now,id);
  state=applyCommand(state,{kind:'comment',id:'demo-1',text:'Após foto'},now,id);state=applyCommand(state,{kind:'comment',id:'demo-2',text:'Independente'},now,id);
  const sent:string[]=[];const result=await synchronize(state,{snapshot:async()=>snapshot(base),send:async op=>{sent.push(op.cardId);return op.kind==='attachment'?{state:'deferred',reason:'Wi-Fi'}:{state:'accepted',card:base.cards[1]};}},async()=>{},()=>now);
  expect(sent).toEqual(['demo-1','demo-2']);expect(result.outbox).toHaveLength(2);expect(result.conflicts??[]).toHaveLength(0);
 });
 it('requires an authenticated offline lease, rejects clock rollback and expires at exactly 24 hours',()=>{
  const start=Date.parse(now),proof={accountId:'a',validatedAt:start,lastSeenAt:start+1000};
  expect(offlineLeaseAllowed(proof,'a',start+1000)).toBe(true);
  expect(offlineLeaseAllowed(proof,'a',start+24*60*60*1000-1)).toBe(true);
  expect(offlineLeaseAllowed(proof,'a',start+24*60*60*1000)).toBe(false);
  expect(offlineLeaseAllowed(proof,'a',start+999)).toBe(false);
  expect(offlineLeaseAllowed(proof,'b',start+1000)).toBe(false);
  expect(offlineLeaseAllowed(null,'a',start+1000)).toBe(false);
  expect(offlineLeaseAllowed({...proof,validatedAt:NaN},'a',start+1000)).toBe(false);
 });
 it('does not drop local changes when the network response is lost after server acceptance',async()=>{
  const base=initial();let state=applyCommand(base,{kind:'comment',id:'demo-1',text:'Persistir'},now,id),stored=state,writes=0,lose=true;const receipts=new Map<string,Activity>();
  const remote={...base.cards[0],serverVersion:2};const transport:SyncTransport={snapshot:async()=>snapshot(base),send:async op=>{if(!receipts.has(op.id)){receipts.set(op.id,remote);writes++;}if(lose){lose=false;throw new Error('Resposta perdida');}return {state:'accepted',card:receipts.get(op.id)!};}};
  await expect(synchronize(state,transport,async next=>{stored=next;},()=>now)).rejects.toThrow(/perdida/);expect(stored.outbox).toHaveLength(1);state=await synchronize(stored,transport,async next=>{stored=next;},()=>now);expect(state.outbox).toHaveLength(0);expect(writes).toBe(1);
 });
 it('keeps the receipt retryable if saving the acknowledgement to SQLite fails',async()=>{
  const base=initial(),state=applyCommand(base,{kind:'complete',id:'demo-1'},now,id);let saved=state,step=0,sends=0;
  const transport:SyncTransport={snapshot:async()=>snapshot(base),send:async()=>{sends++;return {state:'accepted',card:{...base.cards[0],status:'completed',serverVersion:2}};}};
  await expect(synchronize(state,transport,async next=>{if(++step===2)throw new Error('Disco cheio');saved=next;},()=>now)).rejects.toThrow(/Disco/);expect(saved.outbox).toHaveLength(1);await synchronize(saved,transport,async next=>{saved=next;},()=>now);expect(sends).toBe(2);expect(saved.outbox).toHaveLength(0);
 });
 it('blocks successors of a conflicting card but still synchronizes independent cards',async()=>{
  const base=initial();let state=applyCommand(base,{kind:'comment',id:'demo-1',text:'A'},now,id);state=applyCommand(state,{kind:'complete',id:'demo-1'},now,id);state=applyCommand(state,{kind:'comment',id:'demo-2',text:'B'},now,id);const sent:string[]=[];
  const transport:SyncTransport={snapshot:async()=>snapshot(base),send:async op=>{sent.push(op.cardId);return op.cardId==='demo-1'?{state:'conflict',reason:'Mudou na web',card:base.cards[0]}:{state:'accepted',card:base.cards[1]};}};
  const result=await synchronize(state,transport,async()=>{},()=>now);expect(sent).toEqual(['demo-1','demo-2']);expect(result.outbox).toHaveLength(2);expect(result.conflicts).toHaveLength(1);expect(result.cards[0]).toBeDefined();expect(result.cards.find(card=>card.id==='demo-1')?.status).toBe('completed');
 });
 it('archives the whole dependent chain when the user chooses the server version',async()=>{
  let state=initial();state=applyCommand(state,{kind:'complete',id:'demo-1'},now,id);state=applyCommand(state,{kind:'reopen',id:'demo-1',reason:'Continuação offline'},now,id);const copy=state.cards.at(-1)!;state=applyCommand(state,{kind:'comment',id:copy.id,text:'Trabalho novo'},now,id);state={...state,conflicts:[{id:'conflict',operationId:state.outbox[0].id,cardId:'demo-1',reason:'Concorrência',localCard:state.cards[0],serverCard:initial().cards[0],createdAt:now}]};const result=resolveWithServer(state,'conflict',now);expect(result.outbox).toHaveLength(0);expect(result.cards.some(card=>card.id===copy.id)).toBe(false);expect(result.conflicts?.[0].preservedCards?.some(card=>card.id===copy.id)).toBe(true);expect(result.conflicts?.[0].preservedOperations).toHaveLength(3);expect(result.cards.find(card=>card.id==='demo-1')?.status).toBe('pending');
 });
 it('refuses snapshots or pending operations belonging to another identity',async()=>{
  const state=initial();expect(()=>mergeSnapshot(state,{...snapshot(state),accountId:'other'})).toThrow(/outra conta/);expect(()=>mergeSnapshot(state,{...snapshot(state),companyId:'other'})).toThrow(/outra conta/);const queued=applyCommand(state,{kind:'complete',id:'demo-1'},now,id);queued.outbox[0].accountId='other';await expect(synchronize(queued,{snapshot:async()=>snapshot(state),send:async()=>{throw new Error('Must not send');}},async()=>{},()=>now)).rejects.toThrow(/outra conta/);
 });
 it('retains offline file bytes after acknowledgement and a full server refresh',async()=>{
  const base=initial(),local={id:'local-file',uri:'file://persistent/photo.jpg',name:'photo.jpg',mime:'image/jpeg',size:100,createdAt:now};const state=applyCommand(base,{kind:'attachment',id:'demo-1',attachment:local},now,id),op=state.outbox[0],remote={...base.cards[0],serverVersion:2,attachments:[{...local,id:op.id,uri:'',remotePath:'demo-1/'+op.id+'.jpg'}]};let snapshots=0;const result=await synchronize(state,{snapshot:async()=>snapshot(base,++snapshots===1?base.cards:base.cards.map(card=>card.id===remote.id?remote:card)),send:async()=>({state:'accepted',card:remote})},async()=>{},()=>now);expect(result.cards.find(card=>card.id===remote.id)?.attachments[0].uri).toBe(local.uri);expect(result.outbox).toHaveLength(0);
 });
 it('keeps live technician assignment rules and blocks mutation while a conflict is open',()=>{
  const state={...initial(),profile:{...people[0],role:'technician' as const,active:true}};expect(()=>applyCommand(state,{kind:'complete',id:'demo-2'},now,id)).toThrow(/atribuídas/);state.conflicts=[{id:'c',operationId:'op',cardId:'demo-1',reason:'Conflito',localCard:state.cards[0],serverCard:null,createdAt:now}];expect(()=>applyCommand(state,{kind:'complete',id:'demo-1'},now,id)).toThrow(/conflito/);
 });
});
