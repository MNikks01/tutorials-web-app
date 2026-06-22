// Resources routes — tenant-scoped data with S3 per-tenant prefix for attachments
import { Router } from 'express';
import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomUUID } from 'crypto';

export const resourcesRouter = Router();

const s3     = new S3Client({ region: process.env.AWS_REGION });
const BUCKET = process.env.S3_BUCKET;

// GET /api/resources — list tenant's resources (RLS auto-scopes to tenant)
resourcesRouter.get('/', async (req, res, next) => {
  try {
    const { type, search } = req.query;
    const page   = parseInt(req.query.page) || 1;
    const limit  = Math.min(parseInt(req.query.limit) || 20, 100);
    const offset = (page - 1) * limit;

    let whereClause = 'WHERE tenant_id = $1';
    const params    = [req.tenantId];

    if (type) {
      params.push(type);
      whereClause += ` AND type = $${params.length}`;
    }
    if (search) {
      params.push(`%${search}%`);
      whereClause += ` AND (title ILIKE $${params.length} OR description ILIKE $${params.length})`;
    }

    params.push(limit, offset);
    const { rows } = await req.scopedQuery(
      `SELECT id, title, type, description, s3_key, created_by, created_at
       FROM resources
       ${whereClause}
       ORDER BY created_at DESC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    res.json({ resources: rows, page });
  } catch (err) { next(err); }
});

// POST /api/resources — create resource
resourcesRouter.post('/', async (req, res, next) => {
  try {
    const { title, type = 'document', description } = req.body;
    if (!title?.trim()) return res.status(400).json({ error: 'title required' });

    const { rows } = await req.scopedQuery(
      `INSERT INTO resources (tenant_id, title, type, description, created_by)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, title, type, description, created_at`,
      [req.tenantId, title.trim(), type, description || null, req.user.sub]
    );

    res.status(201).json(rows[0]);
  } catch (err) { next(err); }
});

// POST /api/resources/:id/upload — get presigned URL to attach file to resource
// S3 key is scoped to tenants/<tenantId>/ — cross-tenant access is impossible
resourcesRouter.post('/:id/upload', async (req, res, next) => {
  try {
    const { fileName, fileType } = req.body;
    if (!fileName || !fileType) return res.status(400).json({ error: 'fileName and fileType required' });

    // Verify resource belongs to this tenant (RLS handles it)
    const { rows } = await req.scopedQuery(
      `SELECT id FROM resources WHERE id = $1 AND tenant_id = $2`,
      [req.params.id, req.tenantId]
    );
    if (!rows.length) return res.status(404).json({ error: 'Resource not found' });

    // Enforce per-tenant S3 prefix — a user from tenant A cannot write to tenant B's prefix
    const key = `tenants/${req.tenantId}/resources/${req.params.id}/${randomUUID()}-${fileName}`;

    const uploadUrl = await getSignedUrl(s3, new PutObjectCommand({
      Bucket:      BUCKET,
      Key:         key,
      ContentType: fileType,
    }), { expiresIn: 3600 });

    // Store key so download route can use it
    await req.scopedQuery(
      `UPDATE resources SET s3_key = $2, updated_at = NOW() WHERE id = $1 AND tenant_id = $3`,
      [req.params.id, key, req.tenantId]
    );

    res.json({ uploadUrl, key });
  } catch (err) { next(err); }
});

// DELETE /api/resources/:id
resourcesRouter.delete('/:id', async (req, res, next) => {
  try {
    const { rows } = await req.scopedQuery(
      `DELETE FROM resources WHERE id = $1 AND tenant_id = $2 RETURNING s3_key`,
      [req.params.id, req.tenantId]
    );
    if (!rows.length) return res.status(404).json({ error: 'Resource not found' });

    // Delete S3 attachment if present
    if (rows[0].s3_key) {
      await s3.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: rows[0].s3_key }))
        .catch(() => {});  // Non-fatal
    }

    res.status(204).end();
  } catch (err) { next(err); }
});
