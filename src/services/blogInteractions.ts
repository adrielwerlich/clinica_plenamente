import { signInAnonymously } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  Firestore,
  getCountFromServer,
  getDoc,
  increment,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
// Instância do visitante (login anônimo, a mesma do jogador do Treino Cognitivo). O admin usa outra.
import { auth, db } from '../firebase/firebase';

// Curtidas e comentários dos artigos (regras em firestore.rules, "blogs"):
//   blogs/{id}/likes/{uid}    — a curtida de cada visitante, sem IP; só ele lê a dele.
//   blogs/{id}.likeCount      — total público, muda na mesma gravação da curtida.
//   blogs/{id}/comments/{id}  — { authorId, name (até 80), comment (até 120), createdAt, updatedAt? }

export const COMMENT_NAME_MAX = 80;
export const COMMENT_TEXT_MAX = 120;

export type BlogComment = {
  id: string;
  authorId: string;
  name: string;
  comment: string;
  createdAt?: Date;
};

export type CommentResult = { ok: true } | { ok: false; reason: 'invalid' | 'profanity' };

// Palavrões e ofensas comuns. Comparação sem acento e por palavra inteira ("análise" não casa com nada).
const BLOCKED_WORDS = [
  'arrombada', 'arrombado', 'babaca', 'baitola', 'boceta', 'boiola', 'boquete', 'bosta', 'buceta', 'caralho',
  'corna', 'corno', 'cu', 'cuzao', 'cuzona', 'escrota', 'escroto', 'fdp', 'foda', 'fodase', 'fodido', 'fodida',
  'foder', 'fodeu', 'imbecil', 'merda', 'otaria', 'otario', 'piroca', 'porra', 'punheta', 'puta', 'putaria',
  'puto', 'traveco', 'vadia', 'vagabunda', 'vagabundo', 'viado', 'xoxota', 'retardado', 'retardada',
];

const normalize = (text: string) =>
  text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export const containsBlockedWord = (text: string): boolean => {
  const words = normalize(text).split(/[^a-z0-9]+/);
  return words.some(word => BLOCKED_WORDS.includes(word));
};

const visitorUid = async (signInIfNeeded: boolean): Promise<string | null> => {
  await auth.authStateReady();
  if (auth.currentUser) return auth.currentUser.uid;
  if (!signInIfNeeded) return null;
  return (await signInAnonymously(auth)).user.uid;
};

/** Uid do visitante já logado (sem criar login). */
export const currentVisitorUid = () => visitorUid(false);

/** Se este visitante já curtiu o artigo. Sem login ainda, não curtiu. */
export async function hasLikedBlog(blogId: string): Promise<boolean> {
  const uid = await visitorUid(false);
  if (!uid) return false;
  return (await getDoc(doc(db, 'blogs', blogId, 'likes', uid))).exists();
}

/** Curte (liked = true) ou descurte: curtida e contador numa gravação só (as regras exigem). */
export async function setBlogLike(blogId: string, liked: boolean): Promise<void> {
  const uid = await visitorUid(true);
  if (!uid) throw new Error('Visitor sign-in failed.');
  const batch = writeBatch(db);
  const likeRef = doc(db, 'blogs', blogId, 'likes', uid);
  if (liked) batch.set(likeRef, { createdAt: serverTimestamp() });
  else batch.delete(likeRef);
  batch.update(doc(db, 'blogs', blogId), { likeCount: increment(liked ? 1 : -1) });
  await batch.commit();
}

/** Total de comentários (contagem no servidor, sem baixar os comentários). */
export async function getBlogCommentCount(blogId: string): Promise<number> {
  return (await getCountFromServer(collection(db, 'blogs', blogId, 'comments'))).data().count;
}

export function subscribeBlogComments(
  blogId: string,
  callback: (comments: BlogComment[]) => void,
  onError: (error: Error) => void,
) {
  const q = query(collection(db, 'blogs', blogId, 'comments'), orderBy('createdAt', 'asc'));
  return onSnapshot(
    q,
    snapshot => callback(snapshot.docs.map(d => {
      const data = d.data();
      return {
        id: d.id,
        authorId: data.authorId || '',
        name: data.name || '',
        comment: data.comment || '',
        createdAt: data.createdAt instanceof Timestamp ? data.createdAt.toDate() : undefined,
      };
    })),
    onError,
  );
}

const checkComment = (name: string, comment: string): CommentResult | null => {
  if (!name || name.length > COMMENT_NAME_MAX || !comment || comment.length > COMMENT_TEXT_MAX) {
    return { ok: false, reason: 'invalid' };
  }
  if (containsBlockedWord(name) || containsBlockedWord(comment)) return { ok: false, reason: 'profanity' };
  return null;
};

export async function addBlogComment(blogId: string, rawName: string, rawComment: string): Promise<CommentResult> {
  const name = rawName.trim();
  const comment = rawComment.trim();
  const problem = checkComment(name, comment);
  if (problem) return problem;
  const uid = await visitorUid(true);
  if (!uid) throw new Error('Visitor sign-in failed.');
  await addDoc(collection(db, 'blogs', blogId, 'comments'), {
    authorId: uid,
    name,
    comment,
    createdAt: serverTimestamp(),
  });
  return { ok: true };
}

export async function updateBlogComment(
  blogId: string,
  commentId: string,
  rawName: string,
  rawComment: string,
): Promise<CommentResult> {
  const name = rawName.trim();
  const comment = rawComment.trim();
  const problem = checkComment(name, comment);
  if (problem) return problem;
  await updateDoc(doc(db, 'blogs', blogId, 'comments', commentId), {
    name,
    comment,
    updatedAt: serverTimestamp(),
  });
  return { ok: true };
}

/** Apaga um comentário. O autor usa a instância do visitante; o admin passa adminDb para moderar. */
export async function deleteBlogComment(blogId: string, commentId: string, asDb: Firestore = db): Promise<void> {
  await deleteDoc(doc(asDb, 'blogs', blogId, 'comments', commentId));
}
