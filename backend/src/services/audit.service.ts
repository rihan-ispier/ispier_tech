import type { Request } from 'express';
import { query, type Db } from '../db/pool.js';

export interface AuditCtx {
  ip?: string;
  userAgent?: string;
}
export const auditCtx = (req: Request): AuditCtx => ({
  ip: req.ip,
  userAgent: (req.headers['user-agent'] ?? '').toString().slice(0, 300),
});

export interface AuditEntry {
  companyId: string | null;
  actorId?: string | null;
  action: string;
  entityType?: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
}

/** Pass the transaction client so the audit row commits/rolls back atomically with the change it describes. */
export async function audit(db: Db, e: AuditEntry, ctx: AuditCtx = {}) {
  await query(
    `INSERT INTO audit_logs (company_id, actor_id, action, entity_type, entity_id, metadata, ip, user_agent)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [e.companyId, e.actorId ?? null, e.action, e.entityType ?? null, e.entityId ?? null, JSON.stringify(e.metadata ?? {}), ctx.ip ?? null, ctx.userAgent ?? null],
    db,
  );
}

export interface Page {
  page: number;
  pageSize: number;
  offset: number;
}
export function parsePage(q: { page?: unknown; pageSize?: unknown }): Page {
  const page = Math.max(1, Number(q.page) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(q.pageSize) || 25));
  return { page, pageSize, offset: (page - 1) * pageSize };
}

export async function listAuditLogs(
  companyId: string,
  f: { action?: string; actorId?: string; entityType?: string; from?: Date; to?: Date },
  p: Page,
) {
  const where = ['a.company_id = $1'];
  const params: unknown[] = [companyId];
  const add = (sql: string, v: unknown) => {
    params.push(v);
    where.push(sql.replace('?', `$${params.length}`));
  };
  if (f.action) add('a.action = ?', f.action);
  if (f.actorId) add('a.actor_id = ?', f.actorId);
  if (f.entityType) add('a.entity_type = ?', f.entityType);
  if (f.from) add('a.created_at >= ?', f.from);
  if (f.to) add('a.created_at < ?', f.to);
  const w = where.join(' AND ');
  const total = (await query(`SELECT count(*) AS n FROM audit_logs a WHERE ${w}`, params)).rows[0].n as number;
  const rows = (
    await query(
      `SELECT a.id, a.action, a.entity_type, a.entity_id, a.metadata, a.ip, a.created_at,
              a.actor_id, u.name AS actor_name, u.email AS actor_email
         FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_id AND u.company_id = a.company_id
        WHERE ${w}
        ORDER BY a.created_at DESC, a.id DESC
        LIMIT ${p.pageSize} OFFSET ${p.offset}`,
      params,
    )
  ).rows;
  return {
    total,
    page: p.page,
    pageSize: p.pageSize,
    items: rows.map((r) => ({
      id: String(r.id),
      action: r.action,
      entityType: r.entity_type,
      entityId: r.entity_id,
      metadata: r.metadata,
      ip: r.ip,
      createdAt: r.created_at,
      actor: r.actor_id ? { id: r.actor_id, name: r.actor_name, email: r.actor_email } : null,
    })),
  };
}
