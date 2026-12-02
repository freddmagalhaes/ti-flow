import {useEffect,useState} from 'react';
import {AppState,Text,View} from 'react-native';
import * as Crypto from 'expo-crypto';
import {api,ensureSession} from './auth';
import {observePresence} from '../../shared/card-presence';
import type {PresencePerson} from '../../shared/card-presence';
import {useUi} from './ui';
export default function CardPresence({id,accountId,editing,enabled}:{id:string;accountId:string;editing:boolean;enabled:boolean}){
 const {s}=useUi(),[people,setPeople]=useState<PresencePerson[]>([]);
 useEffect(()=>{if(!enabled)return;const instance=Crypto.randomUUID();return observePresence(async mode=>{await ensureSession(accountId);const {data,error}=await api().rpc('card_presence',{p_activity:id,p_instance:instance,p_mode:mode});if(error)throw error;return data;},editing?'editing':'viewing',setPeople,()=>AppState.currentState==='active');},[id,accountId,editing,enabled]);
 return people.length?<View style={s.note}><Text accessibilityRole="alert" style={s.body}>{people.map(p=>`${p.name} ${p.mode==='editing'?'está editando':'está visualizando'}`).join(' · ')}. O card continua disponível.</Text></View>:null;
}
