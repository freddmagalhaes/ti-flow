import type {LocalAttachment} from './model';
export function keepAttachment(_uri:string,_name:string,_mime:string,_id:string,_scope?:{mode:string;accountId:string;companyId:string}):LocalAttachment{throw new Error('Valide os anexos persistentes no Expo Go do celular.');}
export function discardAttachment(_uri:string){}
export async function uploadBytes(_uri:string):Promise<ArrayBuffer>{throw new Error('Valide os arquivos no dispositivo.');}
export async function downloadAttachment(_url:string,_file:LocalAttachment,_scope:{mode:string;accountId:string;companyId:string}):Promise<string>{throw new Error('Valide os arquivos no dispositivo.');}
