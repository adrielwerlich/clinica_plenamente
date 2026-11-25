// Worker do Cloudflare na frente do GitHub Pages (clinicaplenamenteonline.com.br).
//
// Por quê: os robôs de prévia (WhatsApp, Facebook, Telegram, X, LinkedIn) não executam JavaScript; leem só
// as meta tags do HTML. Este Worker devolve o index.html do app com título, descrição e capa do artigo em
// /blogs/<id>, lidos do Firestore na hora. Post novo ganha prévia sem deploy.
//
// O que faz, só nas rotas configuradas no Cloudflare (ver README.md):
// - /blogs/<id>           index.html do app com <title>, description, og:* e twitter:* do artigo (status 200)
// - /blogs/<id>/capa.jpg  capa do artigo (vem em base64 do Firestore, coleção thumbnails)
// - outras rotas do app   repassa ao GitHub Pages; se ele responder 404 (rota do BrowserRouter sem arquivo),
//                         devolve o index.html com status 200
// Qualquer falha ao ler o Firestore cai no index.html padrão: a página nunca quebra por causa da prévia.

const DESCRIPTION_MAX = 160;
const FIRESTORE_CACHE_SECONDS = 300; // post editado aparece na prévia em até 5 min (mais o cache do robô)
const IMAGE_CACHE_SECONDS = 86400; // a URL da capa leva ?v=<thumbnailId>; capa nova = URL nova
const BLOG_ID = /^[A-Za-z0-9]{1,64}$/;

export default {
  async fetch(request, env) {
    if (request.method !== 'GET' && request.method !== 'HEAD') return fetch(request);

    const url = new URL(request.url);
    const parts = url.pathname.split('/').filter(Boolean);

    if (parts[0] === 'blogs' && parts.length >= 2 && BLOG_ID.test(parts[1])) {
      if (parts.length === 2) return blogPage(url, parts[1], env);
      if (parts.length === 3 && parts[2] === 'capa.jpg') return blogCover(parts[1], env);
    }
    return spaRoute(request, url);
  },
};

async function spaRoute(request, url) {
  const response = await fetch(request);
  // Arquivos de verdade (com extensão) passam como vieram, inclusive 404.
  if (response.status !== 404 || /\.[a-z0-9]+$/i.test(url.pathname)) return response;
  return appShell(url, null);
}

async function blogPage(url, id, env) {
  let meta = null;
  try {
    const blog = await getDocument(env, 'blogs', id);
    if (blog && blog.published === true) {
      const canonical = `${url.origin}/blogs/${id}`;
      meta = {
        title: blog.title || 'Clínica Plenamente',
        description: blog.summary?.trim() || excerpt(blog.content || ''),
        url: canonical,
        image: blog.thumbnailId
          ? `${canonical}/capa.jpg?v=${encodeURIComponent(blog.thumbnailId)}`
          : `${url.origin}/logo512.png`,
      };
    }
  } catch (err) {
    console.log(`blog-preview: falha ao ler o post ${id}: ${err}`);
  }
  return appShell(url, meta);
}

async function blogCover(id, env) {
  try {
    const blog = await getDocument(env, 'blogs', id);
    if (blog && blog.published === true && blog.thumbnailId) {
      const thumb = await getDocument(env, 'thumbnails', blog.thumbnailId);
      const match = /^data:(image\/[a-z+.-]+);base64,(.+)$/s.exec(thumb?.thumbnail || '');
      if (match) {
        return new Response(base64ToBytes(match[2]), {
          headers: {
            'Content-Type': match[1],
            'Cache-Control': `public, max-age=${IMAGE_CACHE_SECONDS}`,
          },
        });
      }
    }
  } catch (err) {
    console.log(`blog-preview: falha ao ler a capa do post ${id}: ${err}`);
  }
  return new Response('Capa não encontrada', { status: 404 });
}

// index.html do app (o mesmo do GitHub Pages); com meta, troca as tags de prévia do <head>.
async function appShell(url, meta) {
  const origin = await fetch(new URL('/index.html', url.origin).toString());
  if (!origin.ok) return origin;
  let html = await origin.text();
  if (meta) html = withMeta(html, meta);
  return new Response(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
    },
  });
}

export function withMeta(html, meta) {
  const t = escapeHtml(meta.title);
  const d = escapeHtml(meta.description);
  const u = escapeHtml(meta.url);
  const i = escapeHtml(meta.image);
  const tags = [
    `<title>${t} | Clínica Plenamente</title>`,
    `<meta name="description" content="${d}"/>`,
    `<link rel="canonical" href="${u}"/>`,
    `<meta property="og:site_name" content="Clínica Plenamente"/>`,
    `<meta property="og:locale" content="pt_BR"/>`,
    `<meta property="og:type" content="article"/>`,
    `<meta property="og:title" content="${t}"/>`,
    `<meta property="og:description" content="${d}"/>`,
    `<meta property="og:url" content="${u}"/>`,
    `<meta property="og:image" content="${i}"/>`,
    `<meta property="og:image:alt" content="${t}"/>`,
    `<meta name="twitter:card" content="summary_large_image"/>`,
    `<meta name="twitter:title" content="${t}"/>`,
    `<meta name="twitter:description" content="${d}"/>`,
    `<meta name="twitter:image" content="${i}"/>`,
  ].join('');
  return html
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace(/<meta\s+(?:name="description"|name="twitter:[^"]*"|property="og:[^"]*")[^>]*>/gi, '')
    .replace(/<link\s+rel="canonical"[^>]*>/gi, '')
    .replace(/<\/head>/i, `${tags}</head>`);
}

// Texto corrido do começo do artigo, cortado numa palavra, para posts sem descrição curta.
export function excerpt(content) {
  const text = decodeEntities(content.replace(/<\/(p|h[1-6]|li|div)>/gi, ' ').replace(/<[^>]*>/g, ''))
    .replace(/\s+/g, ' ')
    .trim();
  if (text.length <= DESCRIPTION_MAX) return text;
  const cut = text.slice(0, DESCRIPTION_MAX - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 80 ? cut.slice(0, lastSpace) : cut).replace(/[\s,;:.–-]+$/, '')}…`;
}

function decodeEntities(s) {
  const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
  return s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') {
      const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return named[e.toLowerCase()] ?? m;
  });
}

function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function base64ToBytes(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let k = 0; k < bin.length; k++) bytes[k] = bin.charCodeAt(k);
  return bytes;
}

// Leitura pública pela API REST do Firestore (as regras liberam leitura de blogs e thumbnails).
async function getDocument(env, collection, id) {
  const project = env.FIREBASE_PROJECT_ID;
  const res = await fetch(
    `https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/${collection}/${id}`,
    { cf: { cacheTtl: FIRESTORE_CACHE_SECONDS, cacheEverything: true } },
  );
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Firestore ${res.status}`);
  const doc = await res.json();
  const out = {};
  for (const [key, value] of Object.entries(doc.fields || {})) {
    if ('stringValue' in value) out[key] = value.stringValue;
    else if ('booleanValue' in value) out[key] = value.booleanValue;
  }
  return out;
}
