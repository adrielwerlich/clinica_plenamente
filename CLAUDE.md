# CLAUDE.md — Clínica Plenamente (site)

Contexto compartilhado entre chats/sessões (Claude desktop, extensão do VS Code). Atualize o **Log de progresso** a cada passo concluído, no formato descrito nele.

## Projeto
- App React (CRA, React 19, MUI 7, Firebase 12 Auth+Firestore, HashRouter). Site: https://clinicaplenamenteonline.com.br
- Deploy: GitHub Pages a cada push em `master` (.github/workflows/deploy-pages.yml). **Trabalhar em branch; não dar push em master sem decisão do usuário.**
- `npm start` roda em localhost:8877 (o usuário executa npm start/build).
- Nunca abrir/commitar `.env`.

## Integração do jogo de treino cognitivo
- Origem: projeto Unity 6 em D:/UnityProjects/AI-Game-Lab (build WebGL, UI em português). Histórico: DEVELOPMENT_HISTORY.md naquele repo.
- Branch: `feature/jogo-treino-cognitivo`. Rota: `/treino-cognitivo` (iframe em tela cheia).
- Build em `public/games/treino-cognitivo/` (Gzip + decompression fallback; Brotli exigiria Content-Encoding no host). Binários (~62 MB) **não** são commitados sem decisão do usuário (limite de 100 MB por arquivo no GitHub; alternativa: Firebase Hosting).

## Decisões
- Coleta de dados ampla (estilo pesquisa empírica) no Firestore; login do jogador: Google + e-mail/senha + anônimo (sem Facebook por ora).
- Termos de uso no cadastro: dados para o próprio usuário ver e para a clínica acompanhar; consentimento opcional separado para uso agregado/pesquisa (dado de saúde = sensível na LGPD; validar com jurídico).
- Login de jogador deve ser separado do admin (ProtectedRoute exigir claim `admin`; AuthContext sem `admin_user` no localStorage).
- Firebase Unity SDK não suporta WebGL → ponte .jslib para o SDK web.

## Plano (1 commit por passo)
1. [x] Página/rota/menu do jogo (iframe)
2. [x] Separar login de jogador do admin
3. [ ] Login do jogador (Google, e-mail/senha, anônimo) + termos
4. [ ] Coleções e regras do Firestore (proposta revisada pelo usuário antes do código)
5. [ ] Ponte JS (.jslib) no Unity para enviar logs ao Firestore

## Log de progresso

**Como registrar (obrigatório a cada passo concluído):** uma entrada por passo, em ordem cronológica (mais nova no fim), com:
data · branch e hash do commit · o que mudou (arquivos e comportamento) · decisões e o motivo · o que foi verificado e o que
ficou sem verificar · pendências. Tópicos curtos bastam, mas todos os itens precisam aparecer.
Quando passar de ~30 entradas, mover as mais antigas para `docs/HISTORY.md` e deixar aqui um link no lugar delas.

- **2026-11-04 · `feature/jogo-treino-cognitivo` `fbee4ab`** — rota `/treino-cognitivo`, página com iframe e item no menu lateral; build Unity ainda não copiado. (Entrada anterior ao formato atual.)
- **2026-11-04 · `feature/jogo-treino-cognitivo` `88dd1d4`** — botão "Treino Cognitivo" na navbar fixa (ícone no mobile); build Gzip copiado para `public/games/treino-cognitivo/`, não versionado. (Entrada anterior ao formato atual.)

### 2026-11-05 · `feature/jogo-treino-cognitivo` `c878eb3` — navbar na rota do jogo
- **Mudou:** `src/components/Layout/Layout.tsx`: em `/treino-cognitivo` a navbar mostra Início, Feed e Blog e esconde o botão Treino Cognitivo; nas outras rotas o botão continua.
- **Decisões:** pedido do usuário (a rota do jogo tinha ficado só com o botão do jogo). No AI-Game-Lab ficou decidido: build hospedado via GitHub Release baixado no deploy (opção B), ponte pela página React (opção A), login do jogador no site.
- **Verificado:** `tsc` sem erros; navegador em 1280 e 375 px, nas rotas `/treino-cognitivo` e `/blogs`.
- **Sem verificar:** —
- **Pendências:** —

### 2026-11-05 · `feature/jogo-treino-cognitivo` `c729266` — ponte do jogo (`gameBridge`)
- **Mudou:** `src/services/gameBridge.ts` (novo) e `src/pages/Game/TreinoCognitivo.tsx`: a página expõe `window.treinoCognitivoBridge` v1 ao iframe — estado de login sem uid, e-mail ou nome; gravação em `users/{uid}/<colecao>/<doc>` só em coleções permitidas (hoje só `debug`), com limite de 900 KB e tempo limite de 15 s; erros só com código curto; ponte removida ao sair da página.
- **Decisões:** o uid fica só no site, para o jogo não escolher onde grava e não levar dado pessoal para logs. Coleções de treino só depois do aceite dos termos.
- **Verificado:** `tsc`; no navegador, ponte visível de dentro do iframe e gravações inválidas recusadas (`not-signed-in`, `collection-not-allowed`, `invalid-path`, `invalid-data`). Revisão com ressalvas corrigidas.
- **Sem verificar:** comportamento sem rede.
- **Pendências:** regras definitivas de `users/` (exigir `request.auth.uid == uid` e restringir coleções no servidor).

### 2026-11-05 · `feature/jogo-treino-cognitivo` `3dc61c7` — login anônimo automático e regra temporária
- **Mudou:** `gameBridge.ts` faz login anônimo ao abrir a página do jogo (com nova tentativa na próxima gravação se falhar); `firestore.rules` ganhou regra TEMPORÁRIA para `users/{uid}/debug/{doc}` (só o próprio uid, só os campos do ping).
- **Decisões:** decisão do usuário (P8): dados vão ao Firestore no uid anônimo e a conta é vinculada ao mesmo uid no cadastro.
- **Verificado:** `tsc`; teste ponta a ponta com o build do jogo — "logado (anônimo)" e ping gravado no Firestore depois que o usuário publicou a regra; build Gzip testado pelo usuário no celular.
- **Sem verificar:** se recarregar a página mantém o mesmo uid anônimo.
- **Pendências:** remover a regra `debug` e o gatilho de teste quando as regras definitivas entrarem.

### 2026-11-05 · `feature/jogo-treino-cognitivo` `b88e3ca` — login do admin separado do jogador
- **Mudou:** `src/firebase/firebase.ts` (instância `'admin'`: `adminAuth`/`adminDb`), `AuthContext.tsx`, `ProtectedRoute.tsx`, `pages/Admin/Login.tsx`, `Layout.tsx`, `blogService.ts`, `feedService.ts`. Rotas `/admin` exigem a claim `admin`; fim do `admin_user` no localStorage; Login recusa conta sem a claim e mostra erros em português; Logout só para admin.
- **Decisões:** com o anônimo automático, qualquer visitante via as telas de admin; instâncias separadas fazem o login do admin não derrubar a sessão do jogador e o jogador nunca herdar acesso de admin.
- **Verificado:** `tsc`; anônimo redirecionado de `/admin` para `/admin/login`; blog e feed públicos carregam; ping do jogador continua gravando. Revisão com ressalvas corrigidas.
- **Sem verificar:** sem rede com token vencido.
- **Pendências:** depois do deploy o admin entra de novo uma vez (a sessão antiga ficava na instância padrão).

### 2026-11-05 · `feature/jogo-treino-cognitivo` `c142a3f` — script da permissão admin
- **Mudou:** `scripts/admin-claim/` (novo, com dependências próprias): `set-admin-claim.mjs` dá ou tira a claim `admin` de uma conta usando uma chave de serviço; `.gitignore` da raiz e da pasta bloqueiam chaves de serviço.
- **Decisões:** o login do usuário admin foi recusado porque a conta não tinha a claim; o usuário escolheu o script (em vez de uma lista de e-mails no código) por ser o caminho que já bate com `isAdmin()` das regras.
- **Verificado:** `node --check` do script; um arquivo de chave de teste ficou fora do `git status`.
- **Sem verificar:** execução real do script e login do admin (dependem do usuário).
- **Pendências:** usuário rodar o script, apagar a chave e testar `/admin/login`; conferir se as regras publicadas no Console batem com `firestore.rules`.

### 2026-11-05 · `feature/jogo-treino-cognitivo` `503258f` — formato do log
- **Mudou:** `CLAUDE.md`: regra de registro do log (itens obrigatórios e arquivamento em `docs/HISTORY.md` depois de ~30 entradas); entradas de 05/11 reescritas no formato novo.
- **Decisões:** pedido do usuário, para o log servir de continuidade entre sessões.
- **Verificado:** —
- **Sem verificar:** —
- **Pendências:** —

### 2026-11-05 · `feature/jogo-treino-cognitivo` (sem código; registro) — permissão admin concedida
- **Mudou:** nada no código. O usuário rodou `scripts/admin-claim/set-admin-claim.mjs` no projeto `general-backend-ac34e`; a conta admin ficou com a claim `{"admin":true}`.
- **Decisões:** —
- **Verificado:** login em `/admin/login` com a conta admin abriu o Painel administrativo (confirmado pelo usuário com captura); a chave de serviço não está mais na pasta e nunca entrou no git.
- **Sem verificar:** criar/editar post com a sessão nova do admin; se as regras publicadas no Console batem com `firestore.rules`.
- **Pendências:** testar uma edição no blog ou no feed antes do deploy.

### 2026-11-16 · `feature/jogo-treino-cognitivo` `600507c` — passo 2: jogo vem de um GitHub Release no deploy
- **Mudou:** `.github/workflows/deploy-pages.yml`: lê `.github/treino-cognitivo-release` (TAG, ASSET, SHA256), passa a tag ao build como `REACT_APP_TREINO_COGNITIVO_VERSION` e, depois do `npm run build`, baixa o ZIP do Release deste repositório (`gh release download` com `GITHUB_TOKEN`), confere o SHA-256 e extrai em `build/games/treino-cognitivo/`. `.gitignore`: `/public/games/`. `TreinoCognitivo.tsx`: URL do iframe com `?v=<tag>`.
- **Decisões:** opção B (decisão do usuário): o build de ~64 MB não entra no histórico do git; Release no repositório do site para o workflow baixar sem token extra; SHA-256 fixado para o deploy ser reproduzível; `?v=` para o navegador não usar o `index.html` do jogo em cache (o Pages manda cache de 10 min).
- **Verificado:** YAML válido; leitura do arquivo de versão testada (inclusive com CRLF); conferência do SHA-256 e extração simuladas localmente com o ZIP real; build novo (2026-11-16, com a correção das Mandalas) carrega no site local, com e sem `?v=`, e a ponte grava no Firestore. Teste de edição no blog com o admin novo: ok (usuário). Revisão do workflow: aprovada com ressalvas, aplicadas.
- **Sem verificar:** execução real no GitHub Actions (depende do Release existir); site em produção.
- **Pendências:** usuário criar e **publicar** (não rascunho) o Release `treino-cognitivo-2026-11-16` com o asset `TreinoCognitivo_WebGL_2026-11-16_site.zip`; depois merge em `master` e push (com OK do usuário) e conferir o log do Actions e a página em produção no celular e tablet. Teste das contas anônimas em produção fica para depois (usuário).

### 2026-11-16 · `master` `600507c` (fast-forward da `feature/jogo-treino-cognitivo`) — deploy em produção
- **Mudou:** merge (fast-forward) da branch do jogo no `master` e push, com OK do usuário; GitHub Actions publicou o site.
- **Decisões:** Release `treino-cognitivo-2026-11-16` publicado pelo usuário no GitHub (tamanho e SHA-256 conferidos pela API antes do merge).
- **Verificado:** Actions com sucesso, incluindo "Add Treino Cognitivo game from GitHub Release"; em https://clinicaplenamenteonline.com.br os arquivos do jogo respondem 200; `/#/treino-cognitivo` carrega o jogo (iframe com `?v=treino-cognitivo-2026-11-16`), navbar com Início, Feed e Blog, "logado (anônimo)" e ping gravado no Firestore, sem erros no console; `/#/admin` sem login vai para `/admin/login`.
- **Sem verificar:** produção no celular e no tablet reais; login de admin em produção (o admin entra de novo uma vez); contas anônimas em produção (usuário testa depois).
- **Pendências:** próxima release: edição dos decretos sem rebuild (pedido do usuário; ver DEVELOPMENT_HISTORY.md do Unity); regras definitivas do Firestore e remoção da regra/gatilho `debug`; modelagem dos dados do N-Back e termos.

### 2026-11-25 · `feature/blog-share-preview` `b13feeb` — endereços sem "#" e prévia dos artigos ao compartilhar
- **Mudou:** `src/App.js` usa `BrowserRouter`; `src/index.js` troca links antigos `/#/x` por `/x` antes do roteador; `public/404.html` (spa-github-pages) removido e `scripts/spa-fallback.js` (postbuild) copia `build/index.html` para `build/404.html`; `public/index.html` em pt-BR com og padrão; campo **Descrição curta** (`summary`, até 200) no editor de blog; botão **Compartilhar** no artigo (`navigator.share` no celular, copia `/blogs/<id>` no desktop) e título da aba com o nome do artigo; `cloudflare/blog-preview/` (novo): Worker que responde `/blogs/<id>` com `og:*`/`twitter:*` do artigo lidos do Firestore na hora, `/blogs/<id>/capa.jpg` a partir do base64 e status 200 nas rotas do app; `test.mjs` para testar no Node.
- **Decisões:** usuário escolheu BrowserRouter (endereços sem "#"). Os robôs de prévia não rodam JS nem leem o que vem depois do "#". Como o domínio já passa pelo Cloudflare (plano gratuito), as meta tags vêm de um Worker em vez de páginas geradas no build: post novo ou editado ganha prévia sem deploy (cache de 5 min). Sem pastas por rota no build (o Pages redirecionaria `/blogs` para `/blogs/` e o `Layout` compara caminhos sem barra). Sem o Worker o site funciona igual, só com status 404 nas rotas e prévia genérica. Posts sem descrição usam o começo do texto.
- **Verificado:** `tsc`; `npm run build` (só o aviso antigo de source map do mediapipe); `test.mjs` com posts reais e o `index.html` minificado (meta tags sem duplicar, capa JPEG, post inexistente e rotas do app com 200); no navegador (build servido por simulador do Pages com `.env`): `/#/blogs/<id>` vira `/blogs/<id>` e abre o artigo, Compartilhar copia o link limpo e mostra aviso, lista → artigo → voltar, navbar na rota do jogo (Início, Feed, Blog), `window.treinoCognitivoBridge` presente e iframe em `/games/treino-cognitivo/index.html`, `/admin/blogs/new` sem login vai para `/admin/login`, artigo em 375 px. Capas atuais: 10–158 KB.
- **Sem verificar:** campo Descrição curta salvando no painel (precisa do login admin); jogo carregando (build do jogo não está na worktree); Worker publicado no Cloudflare e prévia real no WhatsApp/Facebook; tablet.
- **Pendências:** usuário testar o editor; merge em `master` e push (OK do usuário; `src/App.js` pode conflitar com a branch do jogo); **depois** do site no ar, publicar o Worker (`cloudflare/blog-preview/README.md`: `npx wrangler login` + `npx wrangler deploy`, ou pelo painel); conferir no depurador do Facebook. A regra de leitura de `thumbnails` não está em `firestore.rules` (o Console libera; conferir).

### 2026-11-25 · `master` `0a504d9` (fast-forward da `feature/blog-share-preview`) — deploy dos endereços sem "#"
- **Mudou:** merge (fast-forward) e push em `master` com OK do usuário; Actions publicou o site (run 45734597207, sucesso).
- **Decisões:** publicar antes do Worker, porque os robôs de prévia só alcançam endereços públicos; o Worker entra depois do site novo no ar (senão `/blogs/<id>` abriria o app antigo).
- **Verificado:** em produção, `/#/blogs/OadvwdL9iuDfxFEkpC8P` vira `/blogs/OadvwdL9iuDfxFEkpC8P`, abre o artigo com título na aba e botão Compartilhar, sem erros no console; `/treino-cognitivo` carrega o jogo (iframe `?v=treino-cognitivo-2026-11-16`, canvas presente, ponte visível do iframe), navbar Início, Feed e Blog. Rotas do app ainda respondem 404 (esperado até o Worker).
- **Sem verificar:** Descrição curta salvando no painel em produção; celular e tablet reais; prévia no WhatsApp/Facebook (depende do Worker).
- **Pendências:** usuário publicar o Worker (`cloudflare/blog-preview/README.md`); depois conferir `og:` servido em `/blogs/<id>`, status 200 nas rotas e o depurador do Facebook.

### 2026-11-26 · `master` (sem código; registro) — Worker `clinica-blog-preview` publicado no Cloudflare
- **Mudou:** o usuário publicou `cloudflare/blog-preview` no Cloudflare; as cinco rotas (`/blogs*`, `/feed*`, `/neuroanatomia*`, `/treino-cognitivo*`, `/admin*`) apontam para o Worker.
- **Decisões:** —
- **Verificado:** prévia no WhatsApp de `/blogs/OadvwdL9iuDfxFEkpC8P` com título, capa e descrição do artigo (captura do usuário); por `curl`: `/blogs/<id>` com `og:*` do artigo, rotas do app e post inexistente com 200, `capa.jpg` 200 `image/jpeg`, jogo em `/games/...` 200 direto do Pages, arquivo inexistente continua 404.
- **Sem verificar:** depurador do Facebook; Descrição curta salvando no painel; celular e tablet reais.
- **Pendências:** preencher a Descrição curta dos artigos (hoje a prévia usa o começo do texto); a regra de leitura de `thumbnails` não está em `firestore.rules` (o Worker depende dela; conferir no Console).

### 2026-12-09 · `master` (sem código; registro) — prévias de links encerradas
- **Mudou:** nada no código. Tarefa das prévias de link encerrada a pedido do usuário.
- **Decisões:** a regra da Descrição curta passou a valer para o agente [PAUTA] (o próprio agente atualizou o item "Formato" dos mestres Blog Plenamente e Blog Yoga MQ). A linha para as instruções do Projeto no claude.ai foi entregue ao usuário, que a cola lá. No site de yoga o campo equivalente é "Resumo" (prévias feitas no repositório do yoga, commit `84c3e99`).
- **Verificado:** o usuário testou no WhatsApp os links dos dois sites e as prévias saem como esperado; a Descrição curta do artigo 1 está salva no Firestore e aparece em `og:description` (confirma que o campo do painel grava em produção).
- **Sem verificar:** depurador do Facebook; tablet.
- **Pendências:** artigo 1 publicado ainda tem "WhatsApp [preencher]" no fecho e o bloco interno "Resumo / Mensagem Plenamente / Seções" no topo (corrigir pelo painel); regra de leitura de `thumbnails` fora de `firestore.rules`; worktree `D:\projetos\react\clinica_plenamente-blog-share` pode ser removida; estes registros (`3e2d644`, `18fd45f` e este) estão sem push.

### 2026-12-09 · `master` (commit abaixo) — regra de leitura das capas em `firestore.rules`
- **Mudou:** `firestore.rules` ganhou `match /thumbnails/{thumbnailId}` (leitura pública, gravação só admin) e um aviso no topo. A worktree `clinica_plenamente-blog-share` e a branch `feature/blog-share-preview` (já em `master`) foram removidas, a pedido do usuário.
- **Decisões:** o arquivo não tinha a regra das capas que o Console já aplica (a lista do blog, os artigos e o Worker de prévias dependem dela). Ao conferir, descobrimos que o projeto Firebase `general-backend-ac34e` é **compartilhado com o site Yoga Mente Quântica** (a coleção `yoga_blogs` responde no mesmo projeto). Então este arquivo não é a cópia completa das regras: publicá-lo inteiro por cima do Console derrubaria o site de yoga. Daí o aviso.
- **Verificado:** diff do arquivo; leitura pública de `thumbnails` e `yoga_blogs` pela API REST.
- **Sem verificar:** regras não publicadas nem testadas no emulador (o Console já libera a leitura).
- **Pendências:** trazer para um arquivo único (de preferência num só repositório) as regras completas publicadas no Console, cobrindo os dois sites; registros sem push (`3e2d644`, `18fd45f`, `94a28bb` e este).

### 2026-12-09 · `master` (commit abaixo) — regras do Firestore endurecidas (dois sites)
- **Mudou:** `firestore.rules` virou a cópia **completa** das regras do projeto `general-backend-ac34e` (clínica + Yoga Mente Quântica): gravação de conteúdo e leitura de rascunhos só com `isAdmin()`; visitante só curte no yoga (`likedIps`) e mexe nos próprios comentários; admin modera qualquer comentário; ping `debug` do jogo mantido. Novo `scripts/firestore-rules-test/` (emulador, 67 casos). No repositório do yoga (`6ce299f`): `CLAUDE.md` e `AGENTS.md` novos e avisos em `HISTORY.md` e `FIRESTORE_*_RULES.md`.
- **Decisões:** as regras do Console liberavam gravação para `request.auth != null`, e os dois sites fazem login anônimo de visitantes (página do jogo; curtir/comentar no yoga): qualquer visitante podia criar, editar ou apagar posts, capas, feed e serviços dos dois sites. A conta admin é a mesma nos dois sites e já tem a claim (sem rodar o script de novo). O arquivo deste repositório passa a ser a fonte da verdade: muda-se aqui, testa-se e cola-se o arquivo inteiro no Console.
- **Verificado:** `npm test` em `scripts/firestore-rules-test` (Temurin JRE 21 + firebase-tools 15.38): 67 ok, 0 falhas.
- **Sem verificar:** regras publicadas no Console e os painéis/curtidas/comentários em produção depois disso.
- **Pendências:** usuário colar o `firestore.rules` inteiro no Console e publicar; depois conferir admin da clínica e do yoga salvando e curtir/comentar no yoga; IPs das curtidas do yoga ficam públicos em `yoga_blogs` (LGPD; mudança no código do yoga); registros sem push.

### 2026-12-09 · `master` (sem código; registro) — regras novas publicadas no Console
- **Mudou:** o usuário publicou no Console o `firestore.rules` completo (`294dc33`).
- **Decisões:** —
- **Verificado:** API REST sem login: `blogs`, `thumbnails`, `feedImages`, `yoga_blogs`, `yoga_thumbnails`, `yoga_service_visibility` e consultas de publicados (`feedPosts`, `yoga_feed_posts`, `yoga_services`) com 200; `feedPosts` sem filtro negado (403). Worker de prévias e `capa.jpg` ok. No navegador, sem erros no console: blog da clínica (27 posts com capa), feed, `/treino-cognitivo` com ping `debug` gravado pelo visitante anônimo; site de yoga com blog (22 posts), serviços e feed.
- **Sem verificar:** admin da clínica e do yoga salvando; curtir e comentar no yoga (com o usuário).
- **Pendências:** os testes acima com o usuário; trocar a senha da conta admin (apareceu em texto aberto numa captura); registros sem push.

### 2026-12-14 · `master` (sem código; registro) — regras novas confirmadas pelo usuário
- **Mudou:** nada no código.
- **Decisões:** —
- **Verificado:** usuário confirmou que, com as regras novas, o admin da clínica e o do yoga salvam e que curtir e comentar no yoga funcionam.
- **Sem verificar:** —
- **Pendências:** trocar a senha da conta admin (apareceu em texto aberto numa captura); IPs das curtidas do yoga públicos em `yoga_blogs` (LGPD; código do yoga); push dos registros locais (com OK do usuário).

### 2026-12-14 · `master` (commit abaixo) — deploy só quando o site muda
- **Mudou:** `.github/workflows/deploy-pages.yml` ganhou `paths-ignore` (Markdown, `.github/prompts`, `.vscode`, `cloudflare/`, `scripts/admin-claim/`, `scripts/firestore-rules-test/`, `firestore.rules`, `firestore.indexes.json`). No yoga, `vercel.json` com `ignoreCommand` equivalente.
- **Decisões:** pedido do usuário: push só de documentação/regras não deve republicar o site. `scripts/spa-fallback.js` continua disparando deploy (entra no build). "Run workflow" manual continua disponível.
- **Verificado:** YAML válido; no yoga, o comando devolve 0 (pula) para diferença só de documentação e 1 (builda) quando há código.
- **Sem verificar:** o próximo push só de documentação sem deploy no Actions e na Vercel.
- **Pendências:** —

### 2026-12-14 · `feature/blog-likes-comments` → `master` — curtidas e comentários no blog
- **Mudou:** artigos publicados ganham Curtir (com total) e Comentar (nome até 80, texto até 120; autor edita/apaga, admin modera) em `src/components/Blog/BlogInteractions.tsx` + `src/services/blogInteractions.ts`. Card da lista com rodapé (data, curtidas, comentários) em `BlogCardFooter.tsx`. `firestore.rules`: curtidas em `{post}/likes/{uid}` (privadas, sem IP) com `likeCount` no post, para `blogs` e `yoga_blogs`; comentários em `blogs/{id}/comments`. Script `scripts/admin-claim/migrate-yoga-likes.mjs` (likedIps → likeCount).
- **Decisões:** pedido do usuário: IPs das curtidas do yoga não podem ficar públicos. Contador só muda junto com a curtida do próprio visitante (batch). Contagem de comentários via `getCountFromServer`, sem contador. Filtro de palavrões próprio e curto (não barra termos clínicos).
- **Verificado:** 117 casos no emulador; tsc/eslint limpos; usuário publicou as regras e testou curtir e comentar em localhost nos dois sites; rodapé conferido em 375/768/1280.
- **Sem verificar:** migração dos likedIps (precisa da chave de serviço); produção após este deploy.
- **Pendências:** rodar `migrate-yoga-likes.mjs`; prévia (resumo) nos cards da clínica.

### 2026-12-14 · `feature/blog-drafts-summary` → `master` — rascunhos privados e resumo nos cards
- **Mudou:** `firestore.rules`: `blogs` só pode ser lido/listado se `published == true` (admin lê tudo). Card da lista mostra a descrição curta (ou o começo do texto), título em 2 linhas, resumo em 3, rodapé de altura fixa no chão. `BlogView` trata leitura recusada como "não encontrado".
- **Decisões:** a regra antiga deixava qualquer um listar a coleção inteira sem login (rascunhos incluídos, texto completo). Consulta pública sem `where('published','==',true)` agora é recusada.
- **Verificado:** 123 casos no emulador; usuário publicou as regras; cards em 375/768/1280.
- **Sem verificar:** rascunho real aberto por visitante (não há rascunhos hoje).
- **Pendências:** remover a regra temporária `users/{uid}/debug` (prompt entregue à sessão do Treino Cognitivo).
