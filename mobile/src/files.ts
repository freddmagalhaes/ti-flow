import {Directory,File,Paths} from 'expo-file-system';
import type {LocalAttachment} from './model';
const extensions=['pdf','png','jpg','jpeg','webp','gif','txt','csv','doc','docx','xls','xlsx','ppt','pptx'];
export function keepAttachment(uri:string,name:string,mime:string,id:string,scope={mode:'demo',accountId:'demo-alex',companyId:'demo-company'}):LocalAttachment{
 const extension=name.split('.').pop()?.toLowerCase();if(!extensions.includes(extension??''))throw new Error('Formato não permitido. Use imagens, PDF, texto ou documentos Office.');
 if(![scope.mode,scope.accountId,scope.companyId].every(value=>/^[a-zA-Z0-9-]+$/.test(value)))throw new Error('Conta ou empresa inválida.');
 const directory=new Directory(Paths.document,'ti-flow',scope.mode,scope.accountId,scope.companyId);directory.create({idempotent:true,intermediates:true});
 const destination=new File(directory,id+'.'+extension);new File(uri).copy(destination);
 const size=destination.size??0;if(size<1||size>10*1024*1024){destination.delete();throw new Error('O arquivo deve ter entre 1 byte e 10 MB.');}
 const types:Record<string,string>={pdf:'application/pdf',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',gif:'image/gif',txt:'text/plain',csv:'text/csv',doc:'application/msword',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',xls:'application/vnd.ms-excel',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',ppt:'application/vnd.ms-powerpoint',pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation'};
 return {id,name,uri:destination.uri,size,mime:types[extension!]??mime,createdAt:new Date().toISOString()};
}
export function discardAttachment(uri:string){const file=new File(uri);if(file.exists)file.delete();}
export async function uploadBytes(uri:string){return new Uint8Array(await new File(uri).bytes()).buffer;}
export async function downloadAttachment(url:string,file:LocalAttachment,scope:{mode:string;accountId:string;companyId:string}){const directory=new Directory(Paths.document,'ti-flow',scope.mode,scope.accountId,scope.companyId);directory.create({idempotent:true,intermediates:true});const extension=file.name.split('.').pop()?.toLowerCase()??'bin';if(!/^[a-z0-9]+$/.test(extension)||![scope.mode,scope.accountId,scope.companyId,file.id].every(value=>/^[a-zA-Z0-9-]+$/.test(value)))throw new Error('Arquivo inválido.');const result=await File.downloadFileAsync(url,new File(directory,file.id+'.'+extension),{idempotent:true});return result.uri;}
