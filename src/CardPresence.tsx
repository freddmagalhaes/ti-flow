import {useEffect,useState} from 'react';
import {supabase} from './repository';
import {observePresence} from '../shared/card-presence';
import type {PresencePerson} from '../shared/card-presence';
export default function CardPresence({id,editing,enabled}:{id:string;editing:boolean;enabled:boolean}){
 const [people,setPeople]=useState<PresencePerson[]>([]);
 useEffect(()=>{const client=supabase;if(!enabled||!client)return;const instance=crypto.randomUUID();return observePresence(async mode=>{const {data,error}=await client.rpc('card_presence',{p_activity:id,p_instance:instance,p_mode:mode});if(error)throw error;return data;},editing?'editing':'viewing',setPeople,()=>document.visibilityState==='visible'&&navigator.onLine);},[id,editing,enabled]);
 return people.length?<div role="status" className="card-presence">{people.map(p=>`${p.name} ${p.mode==='editing'?'está editando':'está visualizando'}`).join(' · ')}. O card continua disponível; alterações concorrentes podem exigir revisão.</div>:null;
}
