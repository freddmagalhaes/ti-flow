export const SITE_URL='https://flow.automacoes.tec.br';
export type PublicPage={path:string;title:string;description:string;article?:boolean};
export function updatePublicMetadata(page:PublicPage,indexable=true){
 document.title=page.title;
 const meta=(key:string,content:string,property=false)=>{const attr=property?'property':'name';let tag=document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);if(!tag){tag=document.createElement('meta');tag.setAttribute(attr,key);document.head.append(tag);}tag.content=content;};
 meta('description',page.description);meta('robots',indexable?'index, follow, max-image-preview:large':'noindex, follow');
 for(const [key,value] of Object.entries({'og:title':page.title,'og:description':page.description,'og:url':SITE_URL+page.path,'og:type':page.article?'article':'website','og:site_name':'TI Flow','og:locale':'pt_BR'}))meta(key,value,true);
 meta('twitter:card','summary');meta('twitter:title',page.title);meta('twitter:description',page.description);
 let canonical=document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');if(!canonical){canonical=document.createElement('link');canonical.rel='canonical';document.head.append(canonical);}canonical.href=SITE_URL+page.path;
}
