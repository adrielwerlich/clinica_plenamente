import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Grid, Card, CardMedia, CardContent, Typography, CircularProgress, Box } from '@mui/material';
import { subscribeToPublishedBlogs } from '../../services/blogService';
import ImageNotSupportedIcon from '@mui/icons-material/ImageNotSupported';
import BlogCardFooter from '../../components/Blog/BlogCardFooter';

import './BlogList.css';

const BlogList = () => {
  const [blogs, setBlogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = subscribeToPublishedBlogs(list => {

      setBlogs(list);
      setLoading(false);
    });
    return () => unsub();
  }, []);

  if (loading) {
    return <Box
      sx={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: '50vh',
      }}
    >
      <CircularProgress />
    </Box>;
  }

  return (
    <div>
      <Typography
        variant="h4"
        align="center"
        sx={{
          mt: 3,
          mb: 2,
          fontWeight: 700,
          letterSpacing: 1,
          fontFamily: '"Montserrat", "Roboto", "Arial", sans-serif',
          color: 'primary.main'
        }}
      >
        Nossas postagens de saúde mental
      </Typography>
      <Grid container spacing={{ xs: 2, sm: 3 }} sx={{ mt: 2, p: { xs: 1, sm: 2 } }}>
        {blogs.map(blog => (
          <Grid  size={{ xs: 12, md: 4 }} key={blog.id}>
            <Card className="blog-card" sx={{ height: '100%', minHeight: 300 }}>
              <Link
                to={`/blogs/${blog.id}`}
                style={{ textDecoration: 'none', color: 'inherit', display: 'flex', flexDirection: 'column', height: '100%' }}
              >
                <CardMedia
                  component="img"
                  height="140"
                  image={blog.thumbnail || undefined}
                  alt={blog.title}
                  sx={{ display: blog.thumbnail ? 'block' : 'none' }}
                />
                {!blog.thumbnail && (
                  <Box
                    display="flex"
                    alignItems="center"
                    justifyContent="center"
                    height={140}
                    bgcolor="#f5f5f5"
                  >
                    <ImageNotSupportedIcon sx={{ fontSize: 48, color: 'grey.500' }} />
                  </Box>
                )}
                <CardContent sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
                  <Typography variant="h6" sx={{ flexGrow: 1 }}>
                    {blog.title.length > 101 ? blog.title.slice(0, 101) + '...' : blog.title}
                  </Typography>
                  <BlogCardFooter blogId={blog.id} createdAt={blog.createdAt} likeCount={blog.likeCount ?? 0} />
                </CardContent>
              </Link>
            </Card>
          </Grid>
        ))}
      </Grid>
    </div>
  );
};

export default BlogList;