import {build,loadEnv} from 'vite';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
const origin='https://flow.automacoes.tec.br';
await build({plugins:[{name:'public-build-no-live-services',enforce:'pre',resolveId(source,importer){if(source==='./repository'&&/src[\\/](Blog|PublicContact)\.tsx$/.test(importer??''))return resolve('scripts/prerender-gateway.ts');}}],build:{ssr:'src/entry-public.tsx',outDir:'.cache/public-render',emptyOutDir:true}});
const {render,publicPages}=await import(pathToFileURL(resolve('.cache/public-render/entry-public.js')));
const shell=await readFile('dist/index.html','utf8');
const escape=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const env=loadEnv('production',process.cwd(),'GOOGLE_SITE_VERIFICATION');
// Search Console ownership token is public HTML metadata, not an API credential.
const publicSeo=JSON.parse(await readFile('config/public-seo.json','utf8'));
const verification=process.env.GOOGLE_SITE_VERIFICATION||env.GOOGLE_SITE_VERIFICATION||publicSeo.googleSiteVerification;
function document(page,html,indexable=true){
 const url=origin+page.path;
 const schema=[{'@context':'https://schema.org','@type':'WebSite','@id':origin+'/#website',name:'TI Flow',alternateName:'Flow',url:origin+'/',inLanguage:'pt-BR'},{'@context':'https://schema.org','@type':page.article?'TechArticle':'WebPage',headline:page.title,name:page.title,description:page.description,url,inLanguage:'pt-BR',isPartOf:{'@id':origin+'/#website'}}];
 const head=`<title>${escape(page.title)}</title><meta name="description" content="${escape(page.description)}"/><meta name="robots" content="${indexable?'index, follow, max-image-preview:large':'noindex, follow'}"/><link rel="canonical" href="${escape(url)}"/><meta property="og:title" content="${escape(page.title)}"/><meta property="og:description" content="${escape(page.description)}"/><meta property="og:url" content="${escape(url)}"/><meta property="og:type" content="${page.article?'article':'website'}"/><meta property="og:site_name" content="TI Flow"/><meta property="og:locale" content="pt_BR"/><meta name="twitter:card" content="summary"/><meta name="twitter:title" content="${escape(page.title)}"/><meta name="twitter:description" content="${escape(page.description)}"/>${verification?`<meta name="google-site-verification" content="${escape(verification)}"/>`:''}<script type="application/ld+json">${JSON.stringify(schema).replace(/</g,'\\u003c')}</script>`;
 return shell.replace(/<title>[\s\S]*?<\/title>/,'').replace(/<meta name="description"[^>]*\/>/,'').replace('</head>',head+'</head>').replace('<div id="root"></div>',`<div id="root">${html}</div>`);
}
for(const page of publicPages){const target=resolve('dist',page.path==='/'?'index.html':page.path.slice(1)+'.html');await mkdir(dirname(target),{recursive:true});await writeFile(target,document(page,render(page.path)));}
await writeFile('dist/app-shell.html',document({path:'/entrar',title:'Acessar meu painel · TI Flow',description:'Entre na sua conta do TI Flow.'},'',false));
await writeFile('dist/404.html',document({path:'/',title:'Página não encontrada · TI Flow',description:'Volte à apresentação ou ao guia de uso do TI Flow.'},'<main><h1>Página não encontrada</h1><p><a href="/">Conhecer o TI Flow</a> · <a href="/blog">Guia de uso</a> · <a href="/entrar">Acessar painel</a></p></main>',false));
await writeFile('dist/robots.txt',`User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`);
await writeFile('dist/sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${publicPages.map(page=>`  <url><loc>${escape(origin+page.path)}</loc></url>`).join('\n')}\n</urlset>\n`);
console.log(`Prerendered ${publicPages.length} public pages; sitemap, robots, private shell and 404 generated.`);
