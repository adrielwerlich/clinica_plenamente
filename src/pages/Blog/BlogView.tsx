import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Container, Typography, Box, CircularProgress, Button, Snackbar } from '@mui/material';
import ShareIcon from '@mui/icons-material/Share';
import { getBlogById } from '../../services/blogService';
import BlogInteractions from '../../components/Blog/BlogInteractions';
import { useNavigate } from 'react-router-dom';

const BlogView = () => {
    const navigate = useNavigate();
  const { id } = useParams();
  const [blog, setBlog] = useState(null);
  const [loading, setLoading] = useState(true);
  const [shareMessage, setShareMessage] = useState('');

  useEffect(() => {
    getBlogById(id)
      .then(data => setBlog(data))
      // Rascunho (ou id inválido) para quem não é admin: as regras recusam a leitura -> "não encontrado".
      .catch(() => setBlog(null))
      .finally(() => setLoading(false));
  }, [id]);

  // Título da aba com o nome do artigo; volta ao padrão ao sair.
  useEffect(() => {
    if (!blog?.title) return;
    const previous = document.title;
    document.title = `${blog.title} | Clínica Plenamente`;
    return () => { document.title = previous; };
  }, [blog?.title]);

  // Link limpo do artigo (sem "#"): o Worker do Cloudflare serve nele título, descrição e capa para a prévia.
  const handleShare = async () => {
    const url = `${window.location.origin}/blogs/${id}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: blog.title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setShareMessage('Link copiado. É só colar no WhatsApp ou nas redes.');
    } catch (err: any) {
      if (err?.name === 'AbortError') return; // o usuário fechou a janela de compartilhar
      setShareMessage(`Não foi possível copiar. Link: ${url}`);
    }
  };

  if (loading)
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <CircularProgress />
      </Box>
    );
  if (!blog) return <Typography sx={{ mt: 4 }}>Blog not found.</Typography>;

  return (
    <Container maxWidth="md" sx={{ mt: 4 }}>
      <Box sx={{ mb: 2 }}>
        <button
          onClick={() => navigate('/blogs')}
          style={{
            padding: '8px 16px',
            borderRadius: 6,
            border: 'none',
            background: '#1976d2',
            color: 'white',
            fontWeight: 500,
            cursor: 'pointer',
            marginBottom: 16
          }}
        >
          ← Voltar para lista
        </button>
      </Box>
      {blog.thumbnail && (
        <Box sx={{ mb: 2 }}>
          <img
            src={blog.thumbnail}
            alt={blog.title}
            style={{
              maxWidth: '100%',
              borderRadius: 8,
              display: 'block',
              margin: '0 auto'
            }}
          />
        </Box>
      )}
      <Typography variant="h4" gutterBottom>{blog.title}</Typography>
      <Button
        variant="outlined"
        startIcon={<ShareIcon />}
        onClick={handleShare}
        sx={{ mb: 2, minHeight: 44 }}
      >
        Compartilhar
      </Button>
      <Typography variant="body1" dangerouslySetInnerHTML={{ __html: blog.content }} />
      {blog.published && <BlogInteractions blogId={id} initialLikeCount={blog.likeCount ?? 0} />}
      <Snackbar
        open={!!shareMessage}
        autoHideDuration={4000}
        onClose={() => setShareMessage('')}
        message={shareMessage}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      />
    </Container>
  );
};

export default BlogView;