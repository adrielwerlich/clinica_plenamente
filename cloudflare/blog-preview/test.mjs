// Teste local do Worker no Node 20+ (sem wrangler): `node cloudflare/blog-preview/test.mjs [idDoPost]`.
// O GitHub Pages é simulado com build/index.html (ou public/index.html); o Firestore é o real (leitura pública).
import { readFileSync, existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import worker, { excerpt, withMeta } from './worker.js';

const root = new URL('../../', import.meta.url);
const indexFile = existsSync(new URL('build/index.html', root)) ? 'build/index.html' : 'public/index.html';
const indexHtml = readFileSync(new URL(indexFile, root), 'utf8');
const SITE = 'https://clinicaplenamenteonline.com.br';
const env = { FIREBASE_PROJECT_ID: 'general-backend-ac34e' };

const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = typeof input === 'string' ? input : input.url;
  if (url.startsWith(SITE)) {
    const path = new URL(url).pathname;
    if (path === '/index.html') return new Response(indexHtml, { headers: { 'Content-Type': 'text/html' } });
    if (path === '/static/js/main.js') return new Response('js');
    return new Response('404 do Pages', { status: 404 });
  }
  return realFetch(input, init);
};
const get = (path) => worker.fetch(new Request(SITE + path), env);
const metaOf = (html, prop) => (new RegExp(`<meta (?:property|name)="${prop}" content="([^"]*)"`).exec(html) || [])[1];

// Funções puras
assert.equal(excerpt('<p>Olá &amp; até&nbsp;logo</p><p>fim</p>'), 'Olá & até logo fim');
assert.ok(excerpt('<p>' + 'palavra '.repeat(40) + '</p>').endsWith('…'));
assert.ok(excerpt('<p>' + 'palavra '.repeat(40) + '</p>').length <= 160);
const escaped = withMeta('<head><title>x</title><meta name="description" content="a"/></head>',
  { title: 'A "B" <c>', description: 'd', url: 'u', image: 'i' });
assert.ok(escaped.includes('content="A &quot;B&quot; &lt;c&gt;"'));
assert.equal((escaped.match(/<title>/g) || []).length, 1);
assert.equal((escaped.match(/name="description"/g) || []).length, 1);

const id = process.argv[2] || 'OadvwdL9iuDfxFEkpC8P';

// Post publicado: meta tags do artigo, status 200
let res = await get(`/blogs/${id}`);
assert.equal(res.status, 200);
let html = await res.text();
const title = metaOf(html, 'og:title');
const description = metaOf(html, 'og:description');
const image = metaOf(html, 'og:image');
console.log({ title, description, image, ogUrl: metaOf(html, 'og:url'), card: metaOf(html, 'twitter:card') });
assert.ok(title && title !== 'Clínica Plenamente');
assert.ok(description && description.length <= 200);
assert.equal((html.match(/property="og:title"/g) || []).length, 1, 'og:title duplicado');
assert.ok(html.includes('<div id="root">'), 'app shell preservado');

// Capa: JPEG de verdade
res = await get(new URL(image).pathname + new URL(image).search);
assert.equal(res.status, 200);
const bytes = new Uint8Array(await res.arrayBuffer());
assert.equal(bytes[0], 0xff); assert.equal(bytes[1], 0xd8);
console.log('capa', res.headers.get('content-type'), Math.round(bytes.length / 1024) + ' KB');

// Post inexistente: index padrão, 200, sem quebrar
res = await get('/blogs/naoExiste123');
assert.equal(res.status, 200);
html = await res.text();
assert.equal(metaOf(html, 'og:title'), metaOf(indexHtml, 'og:title'));
assert.equal((await get('/blogs/naoExiste123/capa.jpg')).status, 404);

// Rotas do app sem arquivo: index com 200; arquivos 404 continuam 404; arquivo existente passa
for (const p of ['/blogs', '/feed', '/treino-cognitivo', '/admin/blogs/abc/edit']) {
  res = await get(p);
  assert.equal(res.status, 200, p);
  assert.ok((await res.text()).includes('<div id="root">'), p);
}
assert.equal((await get('/blogs/x/arquivo.png')).status, 404);
assert.equal(await (await get('/static/js/main.js')).text(), 'js');

console.log('OK: todos os testes do Worker passaram');
