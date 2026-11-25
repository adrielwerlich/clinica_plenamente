// Depois do `react-scripts build`: o GitHub Pages só entrega arquivos, então rotas do BrowserRouter
// abertas direto (ex.: /blogs/abc) recebem o build/404.html, que é uma cópia do index.html e abre o app.
// O status continua 404 no GitHub Pages; o Worker do Cloudflare (cloudflare/blog-preview) devolve essas
// rotas com 200 e põe título, descrição e capa do artigo em /blogs/<id>.
// Não criamos pastas por rota (build/blogs/index.html): o Pages redirecionaria /blogs para /blogs/ e o
// Layout compara caminhos sem a barra final.
const fs = require('fs');
const path = require('path');

const buildDir = path.join(__dirname, '..', 'build');
const indexHtml = path.join(buildDir, 'index.html');

if (!fs.existsSync(indexHtml)) {
  console.error('spa-fallback: build/index.html não encontrado');
  process.exit(1);
}

fs.copyFileSync(indexHtml, path.join(buildDir, '404.html'));
console.log('spa-fallback: build/404.html criado a partir do index.html');
