// src/models/Post.js
import mongoose from 'mongoose';
import slugify from 'slugify';

const postSchema = new mongoose.Schema({
  title:       { type: String, required: true, trim: true, maxlength: 200 },
  slug:        { type: String, unique: true, index: true },
  content:     { type: String, required: true },        // Markdown
  excerpt:     { type: String, maxlength: 500 },
  coverImage:  { type: String },                         // S3 key (served via CloudFront)
  tags:        [{ type: String, lowercase: true, trim: true }],
  status:      { type: String, enum: ['draft', 'published'], default: 'draft' },
  author: {
    id:     { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name:   { type: String, required: true },
    avatar: { type: String },
  },
  publishedAt: { type: Date },
  views:       { type: Number, default: 0 },
  readTime:    { type: Number },   // minutes
}, {
  timestamps: true,
});

// Auto-generate slug from title
postSchema.pre('save', async function(next) {
  if (this.isModified('title')) {
    const base = slugify(this.title, { lower: true, strict: true });
    let slug = base;
    let count = 0;
    // Ensure uniqueness
    while (await Post.findOne({ slug, _id: { $ne: this._id } })) {
      slug = `${base}-${++count}`;
    }
    this.slug = slug;
  }

  // Calculate read time (avg 200 words/min)
  if (this.isModified('content')) {
    const words = this.content.split(/\s+/).length;
    this.readTime = Math.ceil(words / 200);
  }

  // Auto-excerpt
  if (this.isModified('content') && !this.excerpt) {
    this.excerpt = this.content.replace(/[#*`[\]]/g, '').slice(0, 300).trim() + '...';
  }

  // Set publishedAt when status changes to published
  if (this.isModified('status') && this.status === 'published' && !this.publishedAt) {
    this.publishedAt = new Date();
  }

  next();
});

// Index for list queries
postSchema.index({ status: 1, publishedAt: -1 });
postSchema.index({ tags: 1, status: 1 });
postSchema.index({ 'author.id': 1, status: 1 });

// Virtual: CDN URL for cover image
postSchema.virtual('coverImageUrl').get(function() {
  if (!this.coverImage) return null;
  return `https://${process.env.CDN_DOMAIN}/${this.coverImage}`;
});

postSchema.set('toJSON', { virtuals: true });

const Post = mongoose.model('Post', postSchema);
export default Post;
