// Testa D:\projetos\react\clinica_plenamente\firestore.rules no emulador do Firestore.
import { readFileSync } from 'node:fs';
import {
  initializeTestEnvironment, assertSucceeds, assertFails,
} from '@firebase/rules-unit-testing';
import {
  doc, getDoc, setDoc, updateDoc, deleteDoc, addDoc, collection, getDocs, query, where,
  serverTimestamp, arrayUnion, writeBatch, increment, deleteField,
} from 'firebase/firestore';

const rules = readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8');
const env = await initializeTestEnvironment({
  projectId: 'demo-rules-test',
  firestore: { rules, host: '127.0.0.1', port: 8080 },
});

// Dados iniciais (sem regras)
await env.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(doc(db, 'blogs/b1'), { title: 'T', content: 'c', published: true, thumbnailId: 't1' });
  await setDoc(doc(db, 'blogs/bDraft'), { title: 'R', content: 'c', published: false, thumbnailId: 't1' });
  await setDoc(doc(db, 'blogs/b1/comments/cOther'), { authorId: 'anon2', name: 'B', comment: 'oi', createdAt: new Date() });
  await setDoc(doc(db, 'thumbnails/t1'), { thumbnail: 'data:image/jpeg;base64,AA' });
  await setDoc(doc(db, 'feedPosts/pub'), { status: 'published' });
  await setDoc(doc(db, 'feedPosts/draft'), { status: 'draft' });
  await setDoc(doc(db, 'feedImages/i1'), { data: 'x' });
  await setDoc(doc(db, 'yoga_blogs/y1'), { title: 'Y', content: 'c', likedIps: ['9.9.9.9'] });
  await setDoc(doc(db, 'yoga_blogs/y1/comments/cOther'), { authorId: 'anon2', name: 'B', comment: 'oi', createdAt: new Date() });
  await setDoc(doc(db, 'yoga_thumbnails/yt1'), { thumbnail: 'x' });
  await setDoc(doc(db, 'yoga_feed_posts/fpPub'), { status: 'published' });
  await setDoc(doc(db, 'yoga_feed_posts/fpDraft'), { status: 'draft' });
  await setDoc(doc(db, 'yoga_feed_posts/fpPub/media/m1'), { imageData: 'x' });
  await setDoc(doc(db, 'yoga_services/sPub'), { status: 'published' });
  await setDoc(doc(db, 'yoga_services/sDraft'), { status: 'draft' });
  await setDoc(doc(db, 'yoga_service_visibility/sPub'), { status: 'published' });
  await setDoc(doc(db, 'yoga_service_media/smPub'), { imageData: 'x', serviceId: 'sPub', createdBy: 'admin' });
  await setDoc(doc(db, 'yoga_service_media/smDraft'), { imageData: 'x', serviceId: 'sDraft', createdBy: 'admin' });
});

const publicDb = env.unauthenticatedContext().firestore();
const anon = env.authenticatedContext('anon1', { firebase: { sign_in_provider: 'anonymous' } }).firestore();
const anon2 = env.authenticatedContext('anon2', { firebase: { sign_in_provider: 'anonymous' } }).firestore();
const admin = env.authenticatedContext('admin', { admin: true }).firestore();

// Curtir/descurtir como o site faz: curtida e contador na mesma gravação.
const likeBatch = (db, post, uid, step = 1, likeData = { createdAt: serverTimestamp() }) => {
  const b = writeBatch(db);
  if (step > 0) b.set(doc(db, `${post}/likes/${uid}`), likeData);
  else b.delete(doc(db, `${post}/likes/${uid}`));
  b.update(doc(db, post), { likeCount: increment(step) });
  return b.commit();
};

const locale = { title: 't', subtitle: 's', description: 'd', features: ['a', 'b', 'c'] };
const service = (uid) => ({
  status: 'draft', icon: 'lotus', customImageId: null, translations: { pt: locale, en: locale },
  createdBy: uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
});
const feedPost = (uid) => ({
  captionHtml: '<p>x</p>', captionText: 'x', status: 'draft', images: ['m'], createdBy: uid,
  createdAt: serverTimestamp(), updatedAt: serverTimestamp(), publishedAt: null,
});

let passed = 0, failed = 0;
async function t(name, expectOk, fn) {
  try {
    await (expectOk ? assertSucceeds(fn()) : assertFails(fn()));
    passed++; console.log(`ok   ${name}`);
  } catch (e) {
    failed++; console.log(`FAIL ${name}: ${e.message?.split('\n')[0]}`);
  }
}

// ---- Leitura pública (visitante sem login)
await t('publico le post da clinica', true, () => getDoc(doc(publicDb, 'blogs/b1')));
await t('publico NAO le rascunho da clinica', false, () => getDoc(doc(publicDb, 'blogs/bDraft')));
await t('publico NAO lista blogs sem filtro (incluiria rascunhos)', false, () => getDocs(collection(publicDb, 'blogs')));
await t('publico lista blogs publicados (where)', true, () => getDocs(query(collection(publicDb, 'blogs'), where('published', '==', true))));
await t('anonimo NAO le rascunho da clinica', false, () => getDoc(doc(anon, 'blogs/bDraft')));
await t('publico le capa da clinica', true, () => getDoc(doc(publicDb, 'thumbnails/t1')));
await t('publico lista feed publicado (where)', true, () => getDocs(query(collection(publicDb, 'feedPosts'), where('status', '==', 'published'))));
await t('publico NAO le rascunho do feed', false, () => getDoc(doc(publicDb, 'feedPosts/draft')));
await t('publico le imagem do feed', true, () => getDoc(doc(publicDb, 'feedImages/i1')));
await t('publico le post yoga', true, () => getDoc(doc(publicDb, 'yoga_blogs/y1')));
await t('publico le capa yoga', true, () => getDoc(doc(publicDb, 'yoga_thumbnails/yt1')));
await t('publico lista feed yoga publicado', true, () => getDocs(query(collection(publicDb, 'yoga_feed_posts'), where('status', '==', 'published'))));
await t('publico le midia de post publicado', true, () => getDoc(doc(publicDb, 'yoga_feed_posts/fpPub/media/m1')));
await t('publico lista servicos publicados', true, () => getDocs(query(collection(publicDb, 'yoga_services'), where('status', '==', 'published'))));
await t('publico le visibilidade', true, () => getDocs(collection(publicDb, 'yoga_service_visibility')));
await t('publico le imagem de servico publicado', true, () => getDoc(doc(publicDb, 'yoga_service_media/smPub')));
await t('publico NAO le imagem de servico rascunho', false, () => getDoc(doc(publicDb, 'yoga_service_media/smDraft')));
await t('publico NAO grava post', false, () => setDoc(doc(publicDb, 'blogs/x'), { title: 'x' }));

// ---- Visitante anônimo (jogo / curtir no yoga): não pode mexer em conteúdo
await t('anonimo NAO cria post clinica', false, () => setDoc(doc(anon, 'blogs/x'), { title: 'x' }));
await t('anonimo NAO edita post clinica', false, () => updateDoc(doc(anon, 'blogs/b1'), { title: 'hack' }));
await t('anonimo NAO apaga post clinica', false, () => deleteDoc(doc(anon, 'blogs/b1')));
await t('anonimo NAO troca capa clinica', false, () => setDoc(doc(anon, 'thumbnails/t1'), { thumbnail: 'x' }));
await t('anonimo NAO cria feed clinica', false, () => setDoc(doc(anon, 'feedPosts/x'), { status: 'published' }));
await t('anonimo NAO le rascunho feed clinica', false, () => getDoc(doc(anon, 'feedPosts/draft')));
await t('anonimo NAO grava imagem feed clinica', false, () => setDoc(doc(anon, 'feedImages/x'), { data: 'x' }));
await t('anonimo grava o proprio ping', true, () => setDoc(doc(anon, 'users/anon1/debug/ping'), { at: 1, appVersion: 'v', touch: false, uploadedAt: serverTimestamp() }));
await t('anonimo NAO grava ping de outro', false, () => setDoc(doc(anon, 'users/outro/debug/ping'), { at: 1 }));
await t('anonimo NAO cria post yoga', false, () => setDoc(doc(anon, 'yoga_blogs/x'), { title: 'x' }));
await t('anonimo NAO edita titulo yoga', false, () => updateDoc(doc(anon, 'yoga_blogs/y1'), { title: 'hack' }));
await t('anonimo NAO apaga post yoga', false, () => deleteDoc(doc(anon, 'yoga_blogs/y1')));
await t('anonimo NAO troca capa yoga', false, () => setDoc(doc(anon, 'yoga_thumbnails/yt1'), { thumbnail: 'x' }));
await t('anonimo NAO le rascunho feed yoga', false, () => getDoc(doc(anon, 'yoga_feed_posts/fpDraft')));
await t('anonimo NAO cria feed yoga', false, () => setDoc(doc(anon, 'yoga_feed_posts/x'), feedPost('anon1')));
await t('anonimo NAO apaga feed yoga', false, () => deleteDoc(doc(anon, 'yoga_feed_posts/fpPub')));
await t('anonimo NAO cria servico', false, () => setDoc(doc(anon, 'yoga_services/x'), service('anon1')));
await t('anonimo NAO le servico rascunho', false, () => getDoc(doc(anon, 'yoga_services/sDraft')));
await t('anonimo NAO muda visibilidade', false, () => setDoc(doc(anon, 'yoga_service_visibility/sPub'), { status: 'draft', updatedAt: serverTimestamp() }));
await t('anonimo NAO grava imagem de servico', false, () => setDoc(doc(anon, 'yoga_service_media/x'), { imageData: 'x', serviceId: 'sPub', createdBy: 'anon1' }));
await t('anonimo NAO lista imagens de servico', false, () => getDocs(collection(anon, 'yoga_service_media')));
await t('colecao desconhecida negada', false, () => getDoc(doc(anon, 'qualquer/coisa')));

// ---- Curtidas e comentários (os dois sites)
for (const post of ['blogs/b1', 'yoga_blogs/y1']) {
  const site = post.startsWith('yoga') ? 'yoga' : 'clinica';
  await t(`${site}: anonimo NAO edita titulo junto com o contador`, false, () => updateDoc(doc(anon, post), { title: 'hack', likeCount: increment(1) }));
  await t(`${site}: publico (sem login) NAO curte`, false, () => likeBatch(publicDb, post, 'anon1'));
  await t(`${site}: anonimo NAO curte so com o contador`, false, () => updateDoc(doc(anon, post), { likeCount: increment(1) }));
  await t(`${site}: anonimo NAO cria curtida sem o contador`, false, () => setDoc(doc(anon, `${post}/likes/anon1`), { createdAt: serverTimestamp() }));
  await t(`${site}: anonimo NAO soma 2 numa curtida`, false, () => likeBatch(anon, post, 'anon1', 2));
  await t(`${site}: anonimo NAO curte no nome de outro`, false, () => likeBatch(anon, post, 'anon2'));
  await t(`${site}: anonimo NAO grava campo extra na curtida`, false, () => likeBatch(anon, post, 'anon1', 1, { createdAt: serverTimestamp(), ip: '1.1.1.1' }));
  await t(`${site}: anonimo curte`, true, () => likeBatch(anon, post, 'anon1'));
  await t(`${site}: anonimo NAO curte duas vezes`, false, () => likeBatch(anon, post, 'anon1'));
  await t(`${site}: anonimo le a propria curtida`, true, () => getDoc(doc(anon, `${post}/likes/anon1`)));
  await t(`${site}: outro visitante NAO le curtida alheia`, false, () => getDoc(doc(anon2, `${post}/likes/anon1`)));
  await t(`${site}: publico NAO lista curtidas`, false, () => getDocs(collection(publicDb, `${post}/likes`)));
  await t(`${site}: anonimo NAO lista curtidas`, false, () => getDocs(collection(anon, `${post}/likes`)));
  await t(`${site}: outro visitante NAO apaga curtida alheia`, false, () => likeBatch(anon2, post, 'anon1', -1));
  await t(`${site}: outro visitante NAO desconta sem ter curtido`, false, () => updateDoc(doc(anon2, post), { likeCount: increment(-1) }));
  await t(`${site}: segundo visitante curte`, true, () => likeBatch(anon2, post, 'anon2'));
  await t(`${site}: admin lista curtidas`, true, () => getDocs(collection(admin, `${post}/likes`)));
  await t(`${site}: anonimo descurte`, true, () => likeBatch(anon, post, 'anon1', -1));
  await t(`${site}: anonimo NAO grava likedIps`, false, () => updateDoc(doc(anon, post), { likedIps: arrayUnion('1.1.1.1') }));
  const c = (extra = {}) => ({ authorId: 'anon1', name: 'A', comment: 'oi', createdAt: serverTimestamp(), ...extra });
  await t(`${site}: publico le comentarios`, true, () => getDocs(collection(publicDb, `${post}/comments`)));
  await t(`${site}: anonimo comenta`, true, () => setDoc(doc(anon, `${post}/comments/cAnon`), c()));
  await t(`${site}: anonimo NAO comenta com 121 caracteres`, false, () => addDoc(collection(anon, `${post}/comments`), c({ comment: 'x'.repeat(121) })));
  await t(`${site}: anonimo NAO comenta em nome de outro`, false, () => addDoc(collection(anon, `${post}/comments`), c({ authorId: 'anon2' })));
  await t(`${site}: anonimo edita proprio comentario`, true, () => updateDoc(doc(anon, `${post}/comments/cAnon`), { comment: 'novo', updatedAt: serverTimestamp() }));
  await t(`${site}: anonimo NAO edita comentario de outro`, false, () => updateDoc(doc(anon, `${post}/comments/cOther`), { comment: 'hack', updatedAt: serverTimestamp() }));
  await t(`${site}: anonimo NAO apaga comentario de outro`, false, () => deleteDoc(doc(anon, `${post}/comments/cOther`)));
  await t(`${site}: anonimo apaga proprio comentario`, true, () => deleteDoc(doc(anon, `${post}/comments/cAnon`)));
}
await t('clinica: anonimo NAO curte rascunho', false, () => likeBatch(anon, 'blogs/bDraft', 'anon1'));
await t('clinica: anonimo NAO comenta rascunho', false, () => addDoc(collection(anon, 'blogs/bDraft/comments'), { authorId: 'anon1', name: 'A', comment: 'oi', createdAt: serverTimestamp() }));
await t('yoga: anonimo NAO curte post inexistente', false, () => likeBatch(anon, 'yoga_blogs/naoexiste', 'anon1'));
await t('clinica: admin apaga comentario de outro', true, () => deleteDoc(doc(admin, 'blogs/b1/comments/cOther')));
await t('yoga: admin migra likedIps para likeCount', true, () => updateDoc(doc(admin, 'yoga_blogs/y1'), { likeCount: 2, likedIps: deleteField() }));

// ---- Admin (claim admin): pode tudo que o painel faz
await t('admin cria post clinica', true, () => setDoc(doc(admin, 'blogs/novo'), { title: 'x', summary: 's' }));
await t('admin le rascunho da clinica', true, () => getDoc(doc(admin, 'blogs/bDraft')));
await t('admin lista todos os blogs da clinica', true, () => getDocs(collection(admin, 'blogs')));
await t('admin edita post clinica', true, () => updateDoc(doc(admin, 'blogs/b1'), { summary: 'nova' }));
await t('admin grava capa clinica', true, () => setDoc(doc(admin, 'thumbnails/t2'), { thumbnail: 'x' }));
await t('admin apaga post clinica', true, () => deleteDoc(doc(admin, 'blogs/novo')));
await t('admin le rascunho feed clinica', true, () => getDoc(doc(admin, 'feedPosts/draft')));
await t('admin lista todo o feed clinica', true, () => getDocs(collection(admin, 'feedPosts')));
await t('admin grava feed clinica', true, () => setDoc(doc(admin, 'feedPosts/novo'), { status: 'draft' }));
await t('admin grava imagem feed clinica', true, () => setDoc(doc(admin, 'feedImages/novo'), { data: 'x' }));
await t('admin cria post yoga', true, () => setDoc(doc(admin, 'yoga_blogs/novo'), { title: 'x' }));
await t('admin edita post yoga', true, () => updateDoc(doc(admin, 'yoga_blogs/y1'), { title: 'novo', excerpt: 'e' }));
await t('admin apaga comentario de outro', true, () => deleteDoc(doc(admin, 'yoga_blogs/y1/comments/cOther')));
await t('admin grava capa yoga', true, () => setDoc(doc(admin, 'yoga_thumbnails/novo'), { thumbnail: 'x' }));
await t('admin lista todo o feed yoga', true, () => getDocs(collection(admin, 'yoga_feed_posts')));
await t('admin cria feed yoga', true, () => setDoc(doc(admin, 'yoga_feed_posts/novo'), feedPost('admin')));
await t('admin grava midia do feed yoga', true, () => setDoc(doc(admin, 'yoga_feed_posts/novo/media/m1'), { imageData: 'x' }));
await t('admin apaga feed yoga', true, () => deleteDoc(doc(admin, 'yoga_feed_posts/fpDraft')));
await t('admin lista todos os servicos', true, () => getDocs(collection(admin, 'yoga_services')));
await t('admin cria servico', true, () => setDoc(doc(admin, 'yoga_services/novo'), service('admin')));
await t('admin muda visibilidade', true, () => setDoc(doc(admin, 'yoga_service_visibility/novo'), { status: 'draft', updatedAt: serverTimestamp() }));
await t('admin grava imagem de servico', true, () => setDoc(doc(admin, 'yoga_service_media/novo'), { imageData: 'x', serviceId: 'novo', createdBy: 'admin' }));
await t('admin lista imagens de servico', true, () => getDocs(collection(admin, 'yoga_service_media')));
await t('admin apaga post yoga', true, () => deleteDoc(doc(admin, 'yoga_blogs/novo')));

await env.cleanup();
console.log(`\n${passed} ok, ${failed} falhas`);
process.exit(failed ? 1 : 0);
