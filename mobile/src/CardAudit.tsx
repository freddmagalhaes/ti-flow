import {useCallback,useEffect,useRef,useState} from 'react';
import {Text,View} from 'react-native';
import {api,ensureSession} from './auth';
import type {AuditEntry} from './model';
import {Button,useUi} from './ui';
const labels:Record<string,string>={created:'Criação',updated:'Atualização',completed:'Conclusão',reopened:'Continuação criada',deleted:'Exclusão'};
export default function CardAudit({cardId,accountId,companyId,online,cached,onCache}:{cardId:string;accountId:string;companyId:string;online:boolean;cached:AuditEntry[];onCache:(entries:AuditEntry[])=>Promise<void>}){
 const {s}=useUi(),[events,setEvents]=useState(cached),[busy,setBusy]=useState(false),[error,setError]=useState(''),[more,setMore]=useState(true);
 const cache=useRef(onCache);useEffect(()=>{cache.current=onCache;});
 const fetchPage=useCallback(async(offset=0)=>{await ensureSession(accountId);const result=await api().from('audit_events').select('id,actor_name,action,details,created_at').eq('activity_id',cardId).eq('company_id',companyId).order('created_at',{ascending:false}).order('id',{ascending:false}).range(offset,offset+99);if(result.error)throw new Error('Não foi possível consultar o histórico.');return result.data as AuditEntry[];},[accountId,cardId,companyId]);
 useEffect(()=>{if(!online)return;let active=true;void fetchPage().then(next=>{if(active){setEvents(next);setMore(next.length===100);void cache.current(next).catch(()=>{});}}).catch(e=>{if(active)setError(e instanceof Error?e.message:'Histórico indisponível.');});return()=>{active=false;};},[fetchPage,online]);
 async function loadMore(){setBusy(true);try{const next=await fetchPage(events.length),all=[...events,...next.filter(n=>!events.some(e=>e.id===n.id))];setEvents(all);setMore(next.length===100);await onCache(all);}catch(e){setError(e instanceof Error?e.message:'Não foi possível carregar.');}finally{setBusy(false);}}
 return <><Text style={s.body}>{online?'Eventos registrados pelo servidor.':'Últimos eventos baixados neste aparelho. Novas ações locais aparecem na fila até a confirmação.'}</Text>{error!==''&&<Text style={s.body}>{error}</Text>}{events.map(e=><View key={e.id} style={s.card}><Text style={s.label}>{labels[e.action]??e.action} · {e.actor_name}</Text><Text style={s.small}>{new Date(e.created_at).toLocaleString('pt-BR')}</Text>{e.details&&<Text style={s.body}>{e.details}</Text>}</View>)}{!events.length&&<Text style={s.body}>Nenhum evento disponível neste aparelho.</Text>}{more&&events.length>0&&<Button label="Carregar eventos anteriores" secondary disabled={busy||!online} onPress={()=>void loadMore()}/>}</>;
}
