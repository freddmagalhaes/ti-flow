import {Directory,File,Paths} from 'expo-file-system';
import type {LocalAttachment} from './model';
const extensions=['pdf','png','jpg','jpeg','webp','gif','txt','csv','doc','docx','xls','xlsx','ppt','pptx'];
export function keepAttachment(uri:string,name:string,mime:string,id:string):LocalAttachment{
 const extension=name.split('.').pop()?.toLowerCase();if(!extensions.includes(extension??''))throw new Error('Formato não permitido. Use imagens, PDF, texto ou documentos Office.');
 const directory=new Directory(Paths.document,'ti-flow-demo','demo-alex','demo-company');directory.create({idempotent:true,intermediates:true});
 const destination=new File(directory,id+'.'+extension);new File(uri).copy(destination);
 const size=destination.size??0;if(size<1||size>10*1024*1024){destination.delete();throw new Error('O arquivo deve ter entre 1 byte e 10 MB.');}
 return {id,name,uri:destination.uri,size,mime,createdAt:new Date().toISOString()};
}
export function discardAttachment(uri:string){const file=new File(uri);if(file.exists)file.delete();}
