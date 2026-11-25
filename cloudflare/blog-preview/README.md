# Worker de prévias do blog (Cloudflare)

O site é um app React no GitHub Pages, com o Cloudflare na frente do domínio. Os robôs de prévia
(WhatsApp, Facebook, Telegram, X, LinkedIn) não executam JavaScript, então só veriam as meta tags genéricas do
`index.html`. Este Worker responde `/blogs/<id>` com o mesmo `index.html` do app, mas com título, descrição curta
e capa do artigo, lidos do Firestore na hora. **Post novo ou editado ganha prévia sem deploy** (até ~5 min de cache
no Worker; o WhatsApp e o Facebook também guardam a prévia por conta própria).

| Caminho | Resposta |
| --- | --- |
| `/blogs/<id>` | `index.html` com `og:*`/`twitter:*` do artigo (status 200) |
| `/blogs/<id>/capa.jpg?v=<thumbnailId>` | capa do artigo (base64 do Firestore convertido em JPEG) |
| `/blogs`, `/feed`, `/neuroanatomia`, `/treino-cognitivo`, `/admin...` | repassa ao GitHub Pages; se ele der 404 (rota do BrowserRouter sem arquivo), devolve o `index.html` com 200 |

Sem o Worker o site continua funcionando: o `build/404.html` (cópia do `index.html`, gerada por
`scripts/spa-fallback.js`) abre o app em qualquer rota, só que com status 404 e prévia genérica.

## Testar localmente

```
node cloudflare/blog-preview/test.mjs [idDoPost]
```

Simula o GitHub Pages com `build/index.html` (ou `public/index.html`) e lê o Firestore de verdade.

## Publicar (uma vez; depois só quando o código do Worker mudar)

**Antes:** o site com BrowserRouter já precisa estar no ar (senão `/blogs/<id>` abre o app antigo na Home).

Opção A — linha de comando (precisa entrar na conta do Cloudflare no navegador):

```
cd cloudflare/blog-preview
npx wrangler login
npx wrangler deploy
```

O `wrangler.toml` já cria as rotas na zona `clinicaplenamenteonline.com.br`.

Opção B — painel: Workers & Pages → Create → Worker (Hello World) → nome `clinica-blog-preview` → Edit code →
colar `worker.js` → Deploy. Em Settings → Variables, criar `FIREBASE_PROJECT_ID` = `general-backend-ac34e`.
Em Settings → Domains & Routes, adicionar as cinco rotas do `wrangler.toml` na zona do site.

O plano gratuito do Cloudflare cobre 100 mil requisições por dia; só as rotas acima passam pelo Worker
(arquivos do jogo, `/static` e imagens vão direto ao GitHub Pages).

## Conferir em produção

- `curl -s https://clinicaplenamenteonline.com.br/blogs/<id> | grep og:` mostra as tags do artigo.
- Depurador do Facebook: https://developers.facebook.com/tools/debug/ (cola o link e "Extrair novamente").
- O WhatsApp guarda a prévia de um link já enviado; para testar, use um link ainda não enviado
  (ex.: acrescente `?1` no fim).
