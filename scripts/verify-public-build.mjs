import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const origin='https://flow.automacoes.tec.br';
const sitemap=await readFile('dist/sitemap.xml','utf8');
const urls=[...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(match=>match[1]);
assert.equal(urls.length,10);assert.equal(new Set(urls).size,urls.length);
const titles=new Set();
for(const url of urls){
 assert.ok(url.startsWith(origin));assert.ok(!url.includes('?'));assert.ok(!/\/(entrar|app)$/.test(url));
 const path=url.slice(origin.length),html=await readFile('dist/'+(path==='/'?'index':path.slice(1))+'.html','utf8');
 assert.ok(/<h1[ >]/.test(html),`Missing crawlable heading: ${url}`);
 assert.ok(html.includes(`<link rel="canonical" href="${url}"/>`));
 assert.ok(html.includes('content="index, follow, max-image-preview:large"'));
 assert.ok(html.includes('application/ld+json'));assert.ok(html.includes('og:description'));
 const title=html.match(/<title>(.*?)<\/title>/)?.[1];assert.ok(title);assert.ok(!titles.has(title));titles.add(title);
 assert.equal((html.match(/name="description"/g)??[]).length,1);
 for(const link of html.matchAll(/href="(\/[^"#?]*)(?:[?#][^"]*)?"/g)){if(link[1]==='/entrar'||/\.(svg|css|js)$/.test(link[1]))continue;assert.ok(urls.includes(origin+link[1]),`Broken public link ${link[1]} in ${url}`);}
}
const home=await readFile('dist/index.html','utf8');assert.ok(home.includes('quadro Kanban'));assert.ok(home.includes('R$ 59,90'));
const guide=await readFile('dist/blog/quadro-de-atividades.html','utf8');assert.ok(guide.includes('Bloquear a próxima até concluir esta'));
const shell=await readFile('dist/app-shell.html','utf8');assert.ok(shell.includes('noindex, follow'));assert.ok(shell.includes('<div id="root"></div>'));assert.ok(!shell.includes('frederico.magalhaes'));
assert.ok((await readFile('dist/404.html','utf8')).includes('noindex, follow'));
assert.ok((await readFile('dist/robots.txt','utf8')).includes(`Sitemap: ${origin}/sitemap.xml`));
const config=JSON.parse(await readFile('vercel.json','utf8'));assert.ok(!config.rewrites.some(rule=>rule.source.includes('.*')));assert.ok(config.headers.find(rule=>rule.source==='/entrar').headers.some(header=>header.value.includes('noindex')));
console.log('Public SEO build verified: 10 crawlable pages, links, canonical URLs, sitemap and private noindex shell.');
