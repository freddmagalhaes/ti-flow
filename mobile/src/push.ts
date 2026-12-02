import Constants,{ExecutionEnvironment} from 'expo-constants';
import {Platform} from 'react-native';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import {api,ensureSession} from './auth';
import {pushTarget} from '../../shared/push-policy';
import type {PushTarget} from '../../shared/push-policy';
export const supportsPush=Platform.OS!=='web'&&Constants.executionEnvironment!==ExecutionEnvironment.StoreClient;
export const pushReady=supportsPush&&(Platform.OS!=='android'||Constants.expoConfig?.extra?.pushConfigured===true);
const key=(account:string)=>'ti-flow-push-'+account;
type Device={id:string;enabled:boolean};
async function device(accountId:string):Promise<Device>{const cached=await SecureStore.getItemAsync(key(accountId));return cached?JSON.parse(cached):{id:Crypto.randomUUID(),enabled:false};}
export async function pushEnabled(accountId:string){return supportsPush&&(await device(accountId)).enabled;}
export async function enablePush(accountId:string){
 if(!supportsPush)throw new Error('Push será validado no aplicativo instalável. O Expo Go Android não oferece notificações remotas.');
 if(!pushReady)throw new Error('O envio para Android aguarda a configuração do Firebase. As demais funções do app estão disponíveis.');
 const projectId=Constants.easConfig?.projectId??Constants.expoConfig?.extra?.eas?.projectId;
 if(typeof projectId!=='string')throw new Error('Vincule este aplicativo ao projeto Expo antes de ativar notificações.');
 await ensureSession(accountId);const N=await import('expo-notifications');
 if(Platform.OS==='android')await N.setNotificationChannelAsync('flow-updates',{name:'Atualizações do Flow',importance:N.AndroidImportance.DEFAULT,sound:null,vibrationPattern:[],lockscreenVisibility:N.AndroidNotificationVisibility.PRIVATE});
 let permissions=await N.getPermissionsAsync();if(permissions.status!=='granted')permissions=await N.requestPermissionsAsync({ios:{allowAlert:true,allowBadge:false,allowSound:false}});if(permissions.status!=='granted')throw new Error('Permita as notificações nas configurações do celular.');
 const token=(await N.getExpoPushTokenAsync({projectId})).data,entry=await device(accountId);
 const response=await api().rpc('mobile_push_device',{p_device:entry.id,p_token:token,p_platform:Platform.OS,p_enabled:true});if(response.error)throw new Error('Não foi possível registrar notificações.');await SecureStore.setItemAsync(key(accountId),JSON.stringify({...entry,enabled:true}));
}
export async function disablePush(accountId:string){if(!supportsPush)return;const client=api(),entry=await device(accountId);await SecureStore.setItemAsync(key(accountId),JSON.stringify({...entry,enabled:false}));const result=await client.rpc('mobile_push_device',{p_device:entry.id,p_enabled:false});if(result.error)throw new Error('A preferência local foi salva. Reconecte e desative novamente para confirmar no servidor.');}
export async function listenPush(accountId:string,open:(target:PushTarget)=>void){if(!supportsPush)return ()=>{};const N=await import('expo-notifications');N.setNotificationHandler({handleNotification:async()=>({shouldShowBanner:false,shouldShowList:true,shouldPlaySound:false,shouldSetBadge:false})});const handle=(response:import('expo-notifications').NotificationResponse|null)=>{const target=pushTarget(response?.notification.request.content.data,accountId);if(target)open(target);};const subscription=N.addNotificationResponseReceivedListener(handle);handle(N.getLastNotificationResponse());return ()=>{subscription.remove();};}
