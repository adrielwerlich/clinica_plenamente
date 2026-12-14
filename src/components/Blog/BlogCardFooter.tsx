import React, { useEffect, useState } from 'react';
import { Box, Stack, Typography } from '@mui/material';
import CalendarTodayOutlinedIcon from '@mui/icons-material/CalendarTodayOutlined';
import FavoriteBorderIcon from '@mui/icons-material/FavoriteBorder';
import ChatBubbleOutlineIcon from '@mui/icons-material/ChatBubbleOutline';
import { getBlogCommentCount } from '../../services/blogInteractions';

// Rodapé do card na lista do blog: data de publicação à esquerda; curtidas e comentários à direita.

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

type Props = { blogId: string; createdAt?: { seconds?: number } | null; likeCount: number };

const BlogCardFooter = ({ blogId, createdAt, likeCount }: Props) => {
  const [commentCount, setCommentCount] = useState<number | null>(null);

  // Contagem no servidor (não baixa os comentários). Sem rede, o número não aparece.
  useEffect(() => {
    let active = true;
    getBlogCommentCount(blogId)
      .then(count => { if (active) setCommentCount(count); })
      .catch(e => console.warn('[blog] não foi possível contar comentários', (e as { code?: string })?.code));
    return () => { active = false; };
  }, [blogId]);

  const date = createdAt?.seconds ? new Date(createdAt.seconds * 1000) : null;
  const iconSx = { fontSize: 16 };

  return (
    <Stack
      direction="row"
      sx={{
        // Altura fixa: o rodapé é igual em todos os cards
        mt: 1.5, pt: 1.25, height: 44, flexShrink: 0, borderTop: 1, borderColor: 'divider',
        alignItems: 'center', justifyContent: 'space-between', gap: 1, color: 'text.secondary',
      }}
    >
      {date ? (
        <Box
          component="time"
          dateTime={date.toISOString()}
          title={`Publicado em ${date.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })}`}
          sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}
        >
          <CalendarTodayOutlinedIcon sx={iconSx} aria-hidden />
          <Typography variant="body2" component="span">
            {date.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' })}
          </Typography>
        </Box>
      ) : <span />}
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
        <Box
          sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}
          aria-label={plural(likeCount, 'curtida', 'curtidas')}
          title={plural(likeCount, 'curtida', 'curtidas')}
        >
          <FavoriteBorderIcon sx={iconSx} aria-hidden />
          <Typography variant="body2" component="span">{likeCount}</Typography>
        </Box>
        {commentCount !== null && (
          <Box
            sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}
            aria-label={plural(commentCount, 'comentário', 'comentários')}
            title={plural(commentCount, 'comentário', 'comentários')}
          >
            <ChatBubbleOutlineIcon sx={iconSx} aria-hidden />
            <Typography variant="body2" component="span">{commentCount}</Typography>
          </Box>
        )}
      </Stack>
    </Stack>
  );
};

export default BlogCardFooter;
