// src/routes/posts.js
import express from 'express';
import Post from '../models/Post.js';
import { requireAuth } from '../middleware/auth.js';
import { logger } from '../utils/logger.js';

export const postsRouter = express.Router();

// GET /api/posts — public list (paginated, published only)
postsRouter.get('/', async (req, res, next) => {
  try {
    const { page = 1, limit = 10, tag } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const filter = { status: 'published' };
    if (tag) filter.tags = tag.toLowerCase();

    const [posts, total] = await Promise.all([
      Post.find(filter, '-content')   // Exclude full content from list
        .sort({ publishedAt: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      Post.countDocuments(filter),
    ]);

    res.json({
      posts,
      pagination: {
        page:       parseInt(page),
        limit:      parseInt(limit),
        total,
        totalPages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (err) { next(err); }
});

// GET /api/posts/:slug — public single post
postsRouter.get('/:slug', async (req, res, next) => {
  try {
    const post = await Post.findOne({ slug: req.params.slug, status: 'published' });
    if (!post) return res.status(404).json({ error: 'Post not found' });

    // Increment view count (fire-and-forget)
    Post.updateOne({ _id: post._id }, { $inc: { views: 1 } }).catch(() => {});

    res.json(post);
  } catch (err) { next(err); }
});

// POST /api/posts — create (auth required)
postsRouter.post('/', requireAuth, async (req, res, next) => {
  try {
    const { title, content, tags, coverImage, status } = req.body;

    const post = new Post({
      title,
      content,
      tags,
      coverImage,
      status: status || 'draft',
      author: {
        id:   req.user.sub,
        name: req.user.name || req.user.email,
      },
    });

    await post.save();

    logger.info('Post created', { postId: post._id, slug: post.slug, authorId: req.user.sub });
    res.status(201).json(post);
  } catch (err) { next(err); }
});

// PUT /api/posts/:id — update (author only)
postsRouter.put('/:id', requireAuth, async (req, res, next) => {
  try {
    const post = await Post.findOne({ _id: req.params.id, 'author.id': req.user.sub });
    if (!post) return res.status(404).json({ error: 'Post not found or not authorized' });

    const allowedFields = ['title', 'content', 'tags', 'coverImage', 'status', 'excerpt'];
    allowedFields.forEach(field => {
      if (req.body[field] !== undefined) post[field] = req.body[field];
    });

    await post.save();
    res.json(post);
  } catch (err) { next(err); }
});

// DELETE /api/posts/:id
postsRouter.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const result = await Post.deleteOne({ _id: req.params.id, 'author.id': req.user.sub });
    if (result.deletedCount === 0) return res.status(404).json({ error: 'Post not found' });
    res.status(204).end();
  } catch (err) { next(err); }
});
