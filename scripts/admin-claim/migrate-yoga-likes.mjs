// Migração única (dez/2026): curtidas do Yoga Mente Quântica deixam de guardar IP.
// Para cada post em yoga_blogs que ainda tem o campo likedIps (lista de IPs, legível por qualquer pessoa):
//   likeCount = likeCount atual + quantidade de IPs, e o campo likedIps é apagado.
// As curtidas novas ficam em yoga_blogs/{id}/likes/{uid}, privadas (ver firestore.rules).
//
// Uso (dentro de scripts/admin-claim, depois de publicar as regras novas):
//   npm install
//   node migrate-yoga-likes.mjs --key CAMINHO/DA/CHAVE.json            (só mostra o que faria)
//   node migrate-yoga-likes.mjs --key CAMINHO/DA/CHAVE.json --apply    (grava)
//
// Nada de IP é impresso: só o id do post e as contagens.
// A chave de serviço dá acesso total ao projeto: guarde FORA do repositório e apague depois de usar.

import { readFileSync } from 'node:fs';
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

const args = process.argv.slice(2);
const keyIndex = args.indexOf('--key');
const keyPath = keyIndex >= 0 ? args[keyIndex + 1] : undefined;
const apply = args.includes('--apply');

if (!keyPath) {
  console.error('Uso: node migrate-yoga-likes.mjs --key CHAVE.json [--apply]');
  process.exit(1);
}

let serviceAccount;
try {
  serviceAccount = JSON.parse(readFileSync(keyPath, 'utf8'));
} catch (e) {
  console.error('Não consegui ler a chave em', keyPath, '-', e.message);
  process.exit(1);
}

initializeApp({ credential: cert(serviceAccount) });
const db = getFirestore();

try {
  const snap = await db.collection('yoga_blogs').get();
  let changed = 0;
  for (const post of snap.docs) {
    const data = post.data();
    if (!('likedIps' in data)) continue;
    const ips = Array.isArray(data.likedIps) ? data.likedIps.length : 0;
    const before = typeof data.likeCount === 'number' ? data.likeCount : 0;
    const after = before + ips;
    console.log(`${post.id}: ${ips} curtida(s) por IP -> likeCount ${before} => ${after}`);
    if (apply) {
      await post.ref.update({ likeCount: after, likedIps: FieldValue.delete() });
    }
    changed++;
  }
  console.log(`\nProjeto: ${serviceAccount.project_id} · ${snap.size} posts · ${changed} com likedIps`);
  console.log(apply
    ? 'Gravado. Os IPs foram apagados. Agora apague a chave de serviço do seu computador.'
    : 'Nada foi gravado (teste). Rode de novo com --apply para gravar.');
} catch (e) {
  console.error('Falhou:', e.code || e.message);
  process.exit(1);
}
