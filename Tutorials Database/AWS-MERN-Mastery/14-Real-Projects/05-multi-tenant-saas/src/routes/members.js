// Members routes — fully tenant-scoped via RLS + req.tenantId
import { Router } from 'express';
import { CognitoIdentityProviderClient, AdminCreateUserCommand, AdminDisableUserCommand } from '@aws-sdk/client-cognito-identity-provider';

export const membersRouter = Router();

const cognito = new CognitoIdentityProviderClient({ region: process.env.AWS_REGION });

// GET /api/members — list all members in tenant
membersRouter.get('/', async (req, res, next) => {
  try {
    const page  = parseInt(req.query.page)  || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;

    // RLS automatically filters to current tenant (SET LOCAL in withTenantScope)
    const { rows } = await req.scopedQuery(
      `SELECT id, email, name, role, status, created_at
       FROM members
       ORDER BY created_at DESC
       LIMIT $2 OFFSET $3`,
      [req.tenantId, limit, offset]
    );

    const countResult = await req.scopedQuery(
      `SELECT COUNT(*) FROM members WHERE tenant_id = $1`,
      [req.tenantId]
    );

    res.json({
      members: rows,
      total:   parseInt(countResult.rows[0].count),
      page,
      pages:   Math.ceil(countResult.rows[0].count / limit),
    });
  } catch (err) { next(err); }
});

// POST /api/members/invite — invite new member (creates Cognito user + DB record)
membersRouter.post('/invite', requireAdmin, async (req, res, next) => {
  try {
    const { email, name, role = 'member' } = req.body;
    if (!email) return res.status(400).json({ error: 'email required' });
    if (!['member', 'admin'].includes(role)) return res.status(400).json({ error: 'Invalid role' });

    // Check member limit for tenant plan
    const countResult = await req.scopedQuery(
      `SELECT COUNT(*), t.max_members
       FROM members m
       JOIN tenants t ON t.id = m.tenant_id
       WHERE m.tenant_id = $1
       GROUP BY t.max_members`,
      [req.tenantId]
    );
    const count   = parseInt(countResult.rows[0]?.count || 0);
    const maxSize = parseInt(countResult.rows[0]?.max_members || 5);
    if (count >= maxSize) {
      return res.status(402).json({ error: `Member limit reached (${maxSize}). Upgrade plan.` });
    }

    // Create in Cognito
    await cognito.send(new AdminCreateUserCommand({
      UserPoolId: process.env.COGNITO_USER_POOL_ID,
      Username:   email,
      UserAttributes: [
        { Name: 'email',            Value: email },
        { Name: 'email_verified',   Value: 'true' },
        { Name: 'name',             Value: name || email },
        { Name: 'custom:tenant_id', Value: req.tenantId },
        { Name: 'custom:role',      Value: role },
      ],
    }));

    // Insert DB record — tenant_id enforced by RLS
    const { rows } = await req.scopedQuery(
      `INSERT INTO members (tenant_id, email, name, role, status, cognito_sub)
       VALUES ($1, $2, $3, $4, 'invited', $5)
       RETURNING id, email, name, role, status, created_at`,
      [req.tenantId, email, name || email, role, null]  // cognito_sub filled on first login
    );

    res.status(201).json(rows[0]);
  } catch (err) {
    if (err.name === 'UsernameExistsException') {
      return res.status(409).json({ error: 'Email already registered' });
    }
    next(err);
  }
});

// DELETE /api/members/:memberId — remove from tenant (disables Cognito account)
membersRouter.delete('/:memberId', requireAdmin, async (req, res, next) => {
  try {
    const { rows } = await req.scopedQuery(
      `SELECT email, cognito_sub FROM members WHERE id = $1 AND tenant_id = $2`,
      [req.params.memberId, req.tenantId]
    );
    if (!rows.length) return res.status(404).json({ error: 'Member not found' });

    const member = rows[0];

    // Disable in Cognito (use sub if available, otherwise email as username)
    const username = member.cognito_sub || member.email;
    await cognito.send(new AdminDisableUserCommand({
      UserPoolId: process.env.COGNITO_USER_POOL_ID,
      Username:   username,
    })).catch(() => {});

    // Soft-delete — keep audit record
    await req.scopedQuery(
      `UPDATE members SET status = 'removed', updated_at = NOW() WHERE id = $1 AND tenant_id = $2`,
      [req.params.memberId, req.tenantId]
    );

    res.status(204).end();
  } catch (err) { next(err); }
});

function requireAdmin(req, res, next) {
  const role = req.user['custom:role'] || req.user.role;
  if (!['admin', 'superadmin'].includes(role)) {
    return res.status(403).json({ error: 'Admin required' });
  }
  next();
}
