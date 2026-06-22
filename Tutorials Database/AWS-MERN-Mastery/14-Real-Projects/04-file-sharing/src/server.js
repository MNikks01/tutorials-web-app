// Project 4: Secure File Sharing
// Stack: Lambda/ECS + S3 (presigned URLs) + DynamoDB (file metadata) + Cognito
// Key pattern: 3-step presigned upload (presign → direct S3 upload → confirm)
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { S3Client, GetObjectCommand, DeleteObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand, GetCommand, QueryCommand, UpdateCommand, DeleteCommand } from '@aws-sdk/lib-dynamodb';
import { CognitoJwtVerifier } from 'aws-jwt-verify';
import { randomUUID } from 'crypto';

const app = express();
app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({ origin: process.env.ALLOWED_ORIGINS?.split(',') }));
app.use(express.json());
app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 100 }));

const s3 = new S3Client({ region: process.env.AWS_REGION });
const dynamo = DynamoDBDocumentClient.from(new DynamoDBClient({ region: process.env.AWS_REGION }));

const BUCKET = process.env.S3_BUCKET;
const TABLE  = process.env.FILES_TABLE || 'shared-files';

const verifier = CognitoJwtVerifier.create({
  userPoolId: process.env.COGNITO_USER_POOL_ID,
  tokenUse:   'access',
  clientId:   process.env.COGNITO_CLIENT_ID,
});

async function requireAuth(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
  try { req.user = await verifier.verify(auth.slice(7)); next(); }
  catch { res.status(401).json({ error: 'Token invalid' }); }
}

// Step 1: Request presigned upload URL
app.post('/api/files/presign', requireAuth, async (req, res, next) => {
  try {
    const { fileName, fileType, fileSize } = req.body;

    if (fileSize > 100 * 1024 * 1024) return res.status(400).json({ error: 'File too large (max 100MB)' });

    const fileId  = randomUUID();
    const key     = `uploads/${req.user.sub}/${fileId}/${fileName}`;
    const expires = 3600; // 1 hour to complete the upload

    const uploadUrl = await getSignedUrl(s3, new PutObjectCommand({
      Bucket:      BUCKET,
      Key:         key,
      ContentType: fileType,
      ContentLength: fileSize,
    }), { expiresIn: expires });

    // Save pending file record (status: 'pending' until Step 3 confirms)
    await dynamo.send(new PutCommand({
      TableName: TABLE,
      Item: {
        PK:       `USER#${req.user.sub}`,
        SK:       `FILE#${fileId}`,
        fileId,
        fileName,
        fileType,
        fileSize,
        s3Key:    key,
        status:   'pending',
        ownerId:  req.user.sub,
        ownerEmail: req.user.email,
        createdAt: new Date().toISOString(),
        TTL:      Math.floor(Date.now() / 1000) + 7 * 24 * 3600,  // 7 days (pending cleanup)
      },
    }));

    res.json({ fileId, uploadUrl, key });
  } catch (err) { next(err); }
});

// Step 3: Confirm upload complete (client calls after successful S3 PUT)
app.post('/api/files/:fileId/confirm', requireAuth, async (req, res, next) => {
  try {
    // Verify file actually exists in S3
    const { Item } = await dynamo.send(new GetCommand({
      TableName: TABLE,
      Key: { PK: `USER#${req.user.sub}`, SK: `FILE#${req.params.fileId}` },
    }));

    if (!Item || Item.status !== 'pending') {
      return res.status(404).json({ error: 'File not found or already confirmed' });
    }

    await s3.send(new HeadObjectCommand({ Bucket: BUCKET, Key: Item.s3Key }));

    const shareToken = randomUUID();
    const expiresAt  = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();

    await dynamo.send(new UpdateCommand({
      TableName: TABLE,
      Key: { PK: `USER#${req.user.sub}`, SK: `FILE#${req.params.fileId}` },
      UpdateExpression: 'SET #s = :s, shareToken = :t, expiresAt = :e REMOVE #ttl',
      ExpressionAttributeNames: { '#s': 'status', '#ttl': 'TTL' },
      ExpressionAttributeValues: { ':s': 'active', ':t': shareToken, ':e': expiresAt },
    }));

    res.json({
      fileId:     req.params.fileId,
      shareUrl:   `${process.env.APP_URL}/share/${shareToken}`,
      expiresAt,
    });
  } catch (err) { next(err); }
});

// GET /api/files — list my files
app.get('/api/files', requireAuth, async (req, res, next) => {
  try {
    const { Items } = await dynamo.send(new QueryCommand({
      TableName: TABLE,
      KeyConditionExpression: 'PK = :pk AND begins_with(SK, :sk)',
      FilterExpression: '#s = :active',
      ExpressionAttributeNames: { '#s': 'status' },
      ExpressionAttributeValues: {
        ':pk':     `USER#${req.user.sub}`,
        ':sk':     'FILE#',
        ':active': 'active',
      },
    }));
    res.json(Items);
  } catch (err) { next(err); }
});

// GET /api/share/:token — download via share token (no auth needed)
app.get('/api/share/:token', async (req, res, next) => {
  try {
    // Look up by shareToken using GSI
    const { Items } = await dynamo.send(new QueryCommand({
      TableName:              TABLE,
      IndexName:              'shareToken-index',
      KeyConditionExpression: 'shareToken = :t',
      ExpressionAttributeValues: { ':t': req.params.token },
    }));

    const file = Items?.[0];
    if (!file || file.status !== 'active') return res.status(404).json({ error: 'File not found or expired' });
    if (new Date(file.expiresAt) < new Date()) return res.status(410).json({ error: 'Share link expired' });

    // Generate time-limited download URL
    const downloadUrl = await getSignedUrl(s3, new GetObjectCommand({
      Bucket:                     BUCKET,
      Key:                        file.s3Key,
      ResponseContentDisposition: `attachment; filename="${file.fileName}"`,
    }), { expiresIn: 300 });   // 5 minutes

    res.json({
      fileName: file.fileName,
      fileSize: file.fileSize,
      fileType: file.fileType,
      downloadUrl,
    });
  } catch (err) { next(err); }
});

// DELETE /api/files/:fileId
app.delete('/api/files/:fileId', requireAuth, async (req, res, next) => {
  try {
    const { Item } = await dynamo.send(new GetCommand({
      TableName: TABLE,
      Key: { PK: `USER#${req.user.sub}`, SK: `FILE#${req.params.fileId}` },
    }));

    if (!Item) return res.status(404).json({ error: 'File not found' });

    // Delete from S3 and DynamoDB atomically (best effort)
    await Promise.all([
      s3.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: Item.s3Key })),
      dynamo.send(new DeleteCommand({ TableName: TABLE, Key: { PK: Item.PK, SK: Item.SK } })),
    ]);

    res.status(204).end();
  } catch (err) { next(err); }
});

app.get('/api/health', (req, res) => res.json({ status: 'healthy' }));

app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
});

app.listen(5000, '0.0.0.0', () => console.log('File sharing API started on :5000'));
