// Tenant management routes
// Tenant admins can view and update their own tenant; superadmins can provision new tenants
import { Router } from 'express';
import { CognitoIdentityProviderClient, AdminCreateUserCommand, AdminAddUserToGroupCommand } from '@aws-sdk/client-cognito-identity-provider';
import { db } from '../server.js';

export const tenantsRouter = Router();

const cognito = new CognitoIdentityProviderClient({ region: process.env.AWS_REGION });

// GET /api/tenants/me — get caller's tenant info
tenantsRouter.get('/me', async (req, res, next) => {
  try {
    const { rows } = await req.scopedQuery(
      `SELECT id, name, plan, max_members, created_at
       FROM tenants
       WHERE id = $1`,
      [req.tenantId]
    );
    if (!rows.length) return res.status(404).json({ error: 'Tenant not found' });
    res.json(rows[0]);
  } catch (err) { next(err); }
});

// PUT /api/tenants/me — update tenant metadata (admin only)
tenantsRouter.put('/me', requireTenantAdmin, async (req, res, next) => {
  try {
    const { name } = req.body;
    if (!name?.trim()) return res.status(400).json({ error: 'name required' });

    const { rows } = await req.scopedQuery(
      `UPDATE tenants SET name = $2, updated_at = NOW()
       WHERE id = $1
       RETURNING id, name, plan, updated_at`,
      [req.tenantId, name.trim()]
    );
    res.json(rows[0]);
  } catch (err) { next(err); }
});

// POST /api/tenants — provision new tenant (superadmin only)
// Creates DB record + first admin user in Cognito
tenantsRouter.post('/', requireSuperAdmin, async (req, res, next) => {
  try {
    const { name, plan = 'starter', adminEmail, adminName } = req.body;
    if (!name || !adminEmail) return res.status(400).json({ error: 'name and adminEmail required' });

    const client = await db.connect();
    try {
      await client.query('BEGIN');

      // Insert tenant (bypass RLS — superadmin context)
      await client.query(`SET LOCAL app.current_tenant_id = '00000000-0000-0000-0000-000000000000'`);
      const { rows } = await client.query(
        `INSERT INTO tenants (name, plan) VALUES ($1, $2) RETURNING *`,
        [name, plan]
      );
      const tenant = rows[0];

      // Create admin user in Cognito with tenant_id custom attribute
      await cognito.send(new AdminCreateUserCommand({
        UserPoolId:        process.env.COGNITO_USER_POOL_ID,
        Username:          adminEmail,
        TemporaryPassword: generateTempPassword(),
        UserAttributes: [
          { Name: 'email',               Value: adminEmail },
          { Name: 'email_verified',      Value: 'true' },
          { Name: 'name',                Value: adminName || adminEmail },
          { Name: 'custom:tenant_id',    Value: tenant.id },
          { Name: 'custom:role',         Value: 'admin' },
        ],
        MessageAction: 'SUPPRESS',   // Don't send welcome email (we handle it)
      }));

      // Add to tenant's Cognito group for RBAC
      await cognito.send(new AdminAddUserToGroupCommand({
        UserPoolId: process.env.COGNITO_USER_POOL_ID,
        Username:   adminEmail,
        GroupName:  `tenant-${tenant.id}-admins`,
      })).catch(() => {});   // Group may not exist yet — fine

      await client.query('COMMIT');
      res.status(201).json({ tenant, adminEmail });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } catch (err) { next(err); }
});

function requireTenantAdmin(req, res, next) {
  const role = req.user['custom:role'] || req.user.role;
  if (!['admin', 'superadmin'].includes(role)) {
    return res.status(403).json({ error: 'Tenant admin required' });
  }
  next();
}

function requireSuperAdmin(req, res, next) {
  const role = req.user['custom:role'] || req.user.role;
  if (role !== 'superadmin') return res.status(403).json({ error: 'Superadmin required' });
  next();
}

function generateTempPassword() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%';
  return Array.from({ length: 16 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}
