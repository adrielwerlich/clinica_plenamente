import React, { FormEvent, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import FavoriteIcon from '@mui/icons-material/Favorite';
import FavoriteBorderIcon from '@mui/icons-material/FavoriteBorder';
import ChatBubbleOutlineIcon from '@mui/icons-material/ChatBubbleOutline';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { auth, adminDb } from '../../firebase/firebase';
import { useAuth } from '../../context/AuthContext';
import {
  addBlogComment,
  BlogComment,
  COMMENT_NAME_MAX,
  COMMENT_TEXT_MAX,
  CommentResult,
  deleteBlogComment,
  hasLikedBlog,
  setBlogLike,
  subscribeBlogComments,
  updateBlogComment,
} from '../../services/blogInteractions';

// Curtir e comentar no fim do artigo. Visitante entra com login anônimo só ao curtir ou comentar;
// o admin logado no painel pode apagar qualquer comentário (moderação).

const errorText = (result: CommentResult) =>
  'reason' in result && result.reason === 'profanity'
    ? 'O comentário tem palavras ofensivas. Ajuste o texto e tente de novo.'
    : `Preencha o nome (até ${COMMENT_NAME_MAX} caracteres) e o comentário (até ${COMMENT_TEXT_MAX}).`;

const firebaseErrorText = (e: unknown, fallback: string) =>
  (e as { code?: string })?.code === 'auth/operation-not-allowed'
    ? 'Curtidas e comentários estão indisponíveis no momento.'
    : fallback;

const formatCommentDate = (date?: Date) =>
  date ? date.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

type Props = { blogId: string; initialLikeCount?: number };

const BlogInteractions = ({ blogId, initialLikeCount = 0 }: Props) => {
  const { isAdmin } = useAuth();
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(initialLikeCount);
  const [likeBusy, setLikeBusy] = useState(false);
  const [likeError, setLikeError] = useState('');

  const [comments, setComments] = useState<BlogComment[]>([]);
  const [commentsError, setCommentsError] = useState(false);
  const [visitorUid, setVisitorUid] = useState<string | null>(null);

  // Formulário (novo comentário ou edição de um existente)
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [text, setText] = useState('');
  const [formError, setFormError] = useState('');
  const [formBusy, setFormBusy] = useState(false);
  const [actionError, setActionError] = useState('');

  useEffect(() => setLikeCount(initialLikeCount), [initialLikeCount]);

  useEffect(() => onAuthStateChanged(auth, user => setVisitorUid(user?.uid ?? null)), []);

  useEffect(() => {
    let active = true;
    hasLikedBlog(blogId)
      .then(value => { if (active) setLiked(value); })
      .catch(e => console.warn('[blog] não foi possível ler a curtida', (e as { code?: string })?.code));
    return () => { active = false; };
  }, [blogId, visitorUid]);

  useEffect(() => subscribeBlogComments(blogId, setComments, e => {
    console.warn('[blog] comentários indisponíveis', (e as { code?: string })?.code);
    setCommentsError(true);
  }), [blogId]);

  const handleLike = async () => {
    if (likeBusy) return;
    setLikeBusy(true);
    setLikeError('');
    try {
      const next = !liked;
      await setBlogLike(blogId, next);
      setLiked(next);
      setLikeCount(count => Math.max(0, count + (next ? 1 : -1)));
    } catch (e) {
      console.warn('[blog] curtida falhou', (e as { code?: string })?.code);
      setLikeError(firebaseErrorText(e, 'Não foi possível salvar sua curtida. Tente de novo.'));
    } finally {
      setLikeBusy(false);
    }
  };

  const openNewComment = () => {
    setEditingId(null);
    setName('');
    setText('');
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (c: BlogComment) => {
    setEditingId(c.id);
    setName(c.name);
    setText(c.comment);
    setFormError('');
    setFormOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (formBusy) return;
    setFormBusy(true);
    setFormError('');
    try {
      const result = editingId
        ? await updateBlogComment(blogId, editingId, name, text)
        : await addBlogComment(blogId, name, text);
      if ('reason' in result) {
        setFormError(errorText(result));
        return;
      }
      setFormOpen(false);
    } catch (err) {
      console.warn('[blog] comentário falhou', (err as { code?: string })?.code);
      setFormError(firebaseErrorText(err, 'Não foi possível salvar o comentário. Tente de novo.'));
    } finally {
      setFormBusy(false);
    }
  };

  const handleDelete = async (c: BlogComment) => {
    if (!window.confirm('Apagar este comentário?')) return;
    setActionError('');
    try {
      // O próprio autor apaga como visitante; senão, é moderação do admin.
      await deleteBlogComment(blogId, c.id, c.authorId === visitorUid ? undefined : adminDb);
    } catch (err) {
      console.warn('[blog] não foi possível apagar', (err as { code?: string })?.code);
      setActionError('Não foi possível apagar o comentário. Tente de novo.');
    }
  };

  return (
    <Box component="section" aria-label="Curtidas e comentários" sx={{ mt: 4, mb: 6 }}>
      <Divider sx={{ mb: 3 }} />
      <Stack direction="row" spacing={2} sx={{ flexWrap: 'wrap', rowGap: 1.5 }}>
        <Button
          variant={liked ? 'contained' : 'outlined'}
          color="secondary"
          onClick={handleLike}
          disabled={likeBusy}
          aria-pressed={liked}
          startIcon={liked ? <FavoriteIcon /> : <FavoriteBorderIcon />}
          sx={{ minHeight: 44 }}
        >
          {liked ? 'Curtiu' : 'Curtir'}
          {likeCount > 0 && <Box component="span" sx={{ ml: 1, opacity: 0.85 }}>· {likeCount}</Box>}
        </Button>
        <Button variant="outlined" onClick={openNewComment} startIcon={<ChatBubbleOutlineIcon />} sx={{ minHeight: 44 }}>
          Comentar
        </Button>
      </Stack>
      {likeError && <Alert severity="error" sx={{ mt: 2 }}>{likeError}</Alert>}

      <Typography variant="h6" sx={{ mt: 4, mb: 1 }}>
        Comentários{comments.length > 0 ? ` (${comments.length})` : ''}
      </Typography>
      {commentsError && <Alert severity="warning">Não foi possível carregar os comentários agora.</Alert>}
      {actionError && <Alert severity="error" sx={{ mb: 1 }}>{actionError}</Alert>}
      {!commentsError && comments.length === 0 && (
        <Typography variant="body2" color="text.secondary">Seja a primeira pessoa a comentar.</Typography>
      )}
      <Stack spacing={1.5}>
        {comments.map(c => {
          const mine = !!visitorUid && c.authorId === visitorUid;
          return (
            <Box key={c.id} sx={{ p: 1.5, borderRadius: 2, bgcolor: 'grey.50', border: 1, borderColor: 'grey.200' }}>
              <Stack direction="row" sx={{ alignItems: 'flex-start', justifyContent: 'space-between', gap: 1 }}>
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="subtitle2" component="p">
                    {c.name}
                    <Typography component="span" variant="caption" color="text.secondary" sx={{ ml: 1 }}>
                      {formatCommentDate(c.createdAt)}
                    </Typography>
                  </Typography>
                  <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                    {c.comment}
                  </Typography>
                </Box>
                {(mine || isAdmin) && (
                  <Stack direction="row" sx={{ flexShrink: 0 }}>
                    {mine && (
                      <Tooltip title="Editar">
                        <IconButton aria-label="Editar comentário" onClick={() => openEdit(c)} size="medium">
                          <EditOutlinedIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    )}
                    <Tooltip title={mine ? 'Apagar' : 'Apagar (admin)'}>
                      <IconButton aria-label="Apagar comentário" onClick={() => handleDelete(c)} size="medium">
                        <DeleteOutlineIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </Stack>
                )}
              </Stack>
            </Box>
          );
        })}
      </Stack>

      <Dialog open={formOpen} onClose={() => !formBusy && setFormOpen(false)} fullWidth maxWidth="sm">
        <form onSubmit={handleSubmit} noValidate>
          <DialogTitle>{editingId ? 'Editar comentário' : 'Deixe seu comentário'}</DialogTitle>
          <DialogContent>
            <TextField
              label="Seu nome"
              value={name}
              onChange={e => setName(e.target.value)}
              fullWidth
              margin="normal"
              autoFocus
              slotProps={{ htmlInput: { maxLength: COMMENT_NAME_MAX } }}
              helperText={`${name.length}/${COMMENT_NAME_MAX}`}
            />
            <TextField
              label="Comentário"
              value={text}
              onChange={e => setText(e.target.value)}
              fullWidth
              margin="normal"
              multiline
              minRows={3}
              slotProps={{ htmlInput: { maxLength: COMMENT_TEXT_MAX } }}
              helperText={`${text.length}/${COMMENT_TEXT_MAX} · Comentários são públicos.`}
            />
            {formError && <Alert severity="error" sx={{ mt: 1 }}>{formError}</Alert>}
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setFormOpen(false)} disabled={formBusy} sx={{ minHeight: 44 }}>Cancelar</Button>
            <Button type="submit" variant="contained" disabled={formBusy} sx={{ minHeight: 44 }}>
              {formBusy ? 'Salvando…' : editingId ? 'Salvar' : 'Publicar'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
};

export default BlogInteractions;
