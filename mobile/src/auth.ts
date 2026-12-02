import 'react-native-url-polyfill/auto';
import {createClient} from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import {Platform} from 'react-native';
import {backendUrl,publishableKey} from './backend';
import {offlineLeaseAllowed} from './session-policy';
const key='ti-flow-native-session-v1';
const timedFetch:typeof fetch=async(input,init)=>{const controller=new AbortController(),abort=()=>controller.abort();init?.signal?.addEventListener('abort',abort);const timer=setTimeout(abort,20000);try{return await fetch(input,{...init,signal:controller.signal});}finally{clearTimeout(timer);init?.signal?.removeEventListener('abort',abort);}};
const create=()=>createClient(backendUrl,publishableKey,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:timedFetch}});
let connection=create();
export const api=()=>connection;
export class AccessDenied extends Error{}
export interface NativeSession {accountId:string;companyId:string;refreshToken:string;validatedAt:number;lastSeenAt:number}
export async function savedSession():Promise<NativeSession|null>{if(Platform.OS==='web')return null;const value=await SecureStore.getItemAsync(key);if(!value)return null;const session=JSON.parse(value) as NativeSession;if(!session.accountId||!session.companyId||!session.refreshToken||!Number.isFinite(session.validatedAt)||!Number.isFinite(session.lastSeenAt))throw new AccessDenied('Entre novamente para validar a sessão. Os registros locais foram preservados.');return session;}
export async function storeSession(session:NativeSession){if(Platform.OS==='web')throw new Error('O acesso real desta entrega é validado no Expo Go.');await SecureStore.setItemAsync(key,JSON.stringify(session),{keychainAccessible:SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY});}
export async function logout(){const previous=connection;if(Platform.OS!=='web')await SecureStore.deleteItemAsync(key);connection=create();void previous.auth.signOut({scope:'local'}).catch(()=>{/* Offline logout still removes the local credential immediately. */});}
export async function gateway(action:string,body:unknown={},authenticated=false){
 const session=authenticated?(await connection.auth.getSession()).data.session:null;
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
 try{const response=await fetch(`${backendUrl}/functions/v1/ti-flow/${action}`,{method:'POST',headers:{apikey:publishableKey,'Content-Type':'application/json',...(session?{Authorization:`Bearer ${session.access_token}`}:{})},body:JSON.stringify(body),signal:controller.signal});const result=await response.json();if(!response.ok){if(authenticated&&[401,403].includes(response.status))throw new AccessDenied(result.error??'Valide seu acesso novamente.');throw new Error(result.error??'Não foi possível concluir a operação.');}return result;}finally{clearTimeout(timer);}
}
export async function login(username:string,password:string){
 if(Platform.OS==='web')throw new Error('Use o Expo Go para validar contas reais. A prévia web continua em demonstração.');
 connection=create();const result=await gateway('auth/login',{username,password});const response=await connection.auth.setSession(result.session);if(response.error||!response.data.session)throw new Error('Não foi possível iniciar a sessão.');
 if(!result.profile.must_change_password){const now=Date.now();await storeSession({accountId:result.profile.id,companyId:result.profile.company_id,refreshToken:response.data.session.refresh_token,validatedAt:now,lastSeenAt:now});}
 return result.profile as {id:string;company_id:string;must_change_password:boolean};
}
export async function updatePassword(oldPassword:string,password:string){await gateway('auth/password',{old_password:oldPassword,password},true);await logout();}
export async function ensureSession(expectedAccount:string){
 const saved=await savedSession();if(!saved||saved.accountId!==expectedAccount)throw new AccessDenied('Entre novamente nesta conta. Suas pendências foram preservadas.');
 let session=(await connection.auth.getSession()).data.session;
 if(!session||session.user.id!==saved.accountId||(session.expires_at??0)*1000<Date.now()+60000){const response=await connection.auth.refreshSession({refresh_token:saved.refreshToken});if(response.error||!response.data.session){const error=response.error as {status?:number;message?:string}|null;if(error&&[400,401,403].includes(error.status??0))throw new AccessDenied('Sua sessão expirou ou foi revogada. Entre novamente.');throw new Error('Não foi possível renovar a sessão. Verifique a conexão.');}session=response.data.session;if(session.user.id!==expectedAccount)throw new AccessDenied('Sessão de outra conta.');await storeSession({...saved,refreshToken:session.refresh_token});}
 return session;
}
export async function markValidated(accountId:string,companyId:string){const session=await savedSession();if(!session||session.accountId!==accountId)throw new AccessDenied('Sessão de outra conta.');const now=Date.now();await storeSession({...session,companyId,validatedAt:now,lastSeenAt:now});return new Date(now).toISOString();}
export async function validateOfflineSession(accountId:string){const session=await savedSession(),now=Date.now();if(!offlineLeaseAllowed(session,accountId,now)||!session)throw new AccessDenied('Conecte e valide seu acesso. Suas alterações locais estão preservadas.');await storeSession({...session,lastSeenAt:now});}
