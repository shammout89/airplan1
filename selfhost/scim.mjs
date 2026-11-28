import {createHash,randomBytes,randomUUID,timingSafeEqual} from 'node:crypto';
import {localRoles,roleLabels} from './auth.mjs';

// SCIM 2.0 user provisioning for an external identity provider.
// Tokens are owner-issued, stored as SHA-256 digests, and revocable immediately.
// Groups are a virtual view of workspace roles; role changes go through the
// user's Aeroplan extension attribute so the members table stays the single source.

const SCHEMAS = {
  user: 'urn:ietf:params:scim:schemas:core:2.0:User',
  group: 'urn:ietf:params:scim:schemas:core:2.0:Group',
  list: 'urn:ietf:params:scim:api:messages:2.0:ListResponse',
  patch: 'urn:ietf:params:scim:api:messages:2.0:PatchOp',
  error: 'urn:ietf:params:scim:api:messages:2.0:Error',
  service: 'urn:ietf:params:scim:schemas:core:2.0:ServiceProviderConfig',
  aeroplan: 'urn:aeroplan:params:scim:schemas:extension:2.0:User',
};
const CONTENT = 'application/scim+json';
const hash = value => createHash('sha256').update(String(value)).digest('hex');
const ROLE_SET = new Set(localRoles);

export class SCIMError extends Error {
  constructor(status, detail, scimType) {
    super(detail);
    this.status = status;
    this.scimType = scimType;
  }
}

const str = (value, label, max = 200) => {
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new SCIMError(400, 'قيمة غير صالحة: ' + label, 'invalidValue');
  return value.trim();
};

function userFilter(raw) {
  const value = String(raw || '').trim();
  if (!value) return null;
  const match = /^(userName|externalId|active)\s+eq\s+(.+)$/i.exec(value);
  if (!match) throw new SCIMError(400, 'مرشح SCIM غير مدعوم؛ المدعوم userName/externalId/active eq', 'invalidFilter');
  let target = match[2].trim();
  if (/^".*"$/.test(target)) target = target.slice(1, -1);
  if (match[1].toLowerCase() === 'active') {
    if (!/^(true|false)$/i.test(target)) throw new SCIMError(400, 'قيمة مرشح active غير صالحة', 'invalidFilter');
    return {key: 'active', value: target.toLowerCase() === 'true'};
  }
  if (!target || target.length > 200) throw new SCIMError(400, 'قيمة المرشح طويلة أو فارغة', 'invalidFilter');
  const key = match[1].toLowerCase() === 'username' ? 'userName' : match[1].toLowerCase() === 'externalid' ? 'externalId' : 'active';
  return {key, value: target.toLowerCase()};
}

export class SCIMService {
  constructor(db, options = {}) {
    this.db = db;
    this.sql = db.sqlite;
    this.auth = options.auth;
    this.now = options.now || Date.now;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS _local_scim_tokens(id TEXT PRIMARY KEY,name TEXT NOT NULL,token_hash TEXT NOT NULL UNIQUE,created_by TEXT NOT NULL,created TEXT NOT NULL,revoked TEXT,last_used TEXT);
CREATE INDEX IF NOT EXISTS _local_scim_tokens_hash ON _local_scim_tokens(token_hash);`);
  }

  // ---- token management (owner-only at the HTTP boundary) ----
  async issueToken(actor, name) {
    const label = str(name, 'اسم رمز التزويد', 100);
    const token = 'scim_' + randomBytes(24).toString('base64url');
    const now = new Date(this.now()).toISOString(), id = randomUUID();
    await this.db.prepare('INSERT INTO _local_scim_tokens VALUES(?,?,?,?,?,NULL,NULL)').bind(id, label, hash(token), actor.id, now).run();
    await this.auth.audit(actor.id, 'scim-token-issue', id);
    return {id, name: label, token, created: now};
  }

  async tokens() {
    const {results} = await this.db.prepare('SELECT id,name,created_by,created,revoked,last_used FROM _local_scim_tokens ORDER BY created DESC').all();
    return results.map(row => ({...row}));
  }

  async revokeToken(actor, id) {
    const row = await this.db.prepare('SELECT * FROM _local_scim_tokens WHERE id=?').bind(String(id || '')).first();
    if (!row) throw new SCIMError(404, 'رمز التزويد غير موجود', 'notFound');
    if (row.revoked) return {id: row.id, revoked: row.revoked};
    const now = new Date(this.now()).toISOString();
    await this.db.prepare('UPDATE _local_scim_tokens SET revoked=? WHERE id=?').bind(now, row.id).run();
    await this.auth.audit(actor.id, 'scim-token-revoke', row.id);
    return {id: row.id, revoked: now};
  }

  async authenticate(authorization) {
    const value = String(authorization || '');
    if (!value.startsWith('Bearer ')) return null;
    const token = value.slice(7).trim();
    if (!/^scim_[A-Za-z0-9_-]{30,80}$/.test(token)) return null;
    const digest = hash(token);
    const row = await this.db.prepare('SELECT * FROM _local_scim_tokens WHERE token_hash=? AND revoked IS NULL').bind(digest).first();
    if (!row) return null;
    const expected = Buffer.from(row.token_hash, 'hex'), received = Buffer.from(digest, 'hex');
    if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null;
    await this.db.prepare('UPDATE _local_scim_tokens SET last_used=? WHERE id=?').bind(new Date(this.now()).toISOString(), row.id).run();
    return {id: row.id, name: row.name};
  }

  // ---- representations ----
  async #member(email) {
    return this.db.prepare("SELECT * FROM members WHERE workspace_id='maintenance-department' AND email=?").bind(email).first();
  }

  async user(userId) {
    const user = await this.auth.user(userId);
    if (!user) return null;
    const member = await this.auth.membership(user.id);
    if (!member) return null;
    const active = !!user.enabled && member.state === 'active';
    return {
      schemas: [SCHEMAS.user, SCHEMAS.aeroplan],
      id: user.id,
      userName: user.email,
      name: {formatted: user.name},
      displayName: user.name,
      active,
      groups: [{value: member.role, display: roleLabels[member.role] || member.role, $ref: '/scim/v2/Groups/' + member.role, type: 'direct'}],
      [SCHEMAS.aeroplan]: {role: member.role},
      meta: {resourceType: 'User', created: user.created, lastModified: member.updated || user.created, location: '/scim/v2/Users/' + user.id},
    };
  }

  async #all() {
    const {results} = await this.db.prepare("SELECT u.id FROM _local_users u JOIN members m ON m.user_id=u.id AND m.workspace_id='maintenance-department' ORDER BY u.created").all();
    const users = await Promise.all(results.map(row => this.user(row.id)));
    return users.filter(Boolean);
  }

  async group(role) {
    if (!ROLE_SET.has(role)) return null;
    const {results: members} = await this.db.prepare("SELECT u.id,u.email,u.name FROM _local_users u JOIN members m ON m.user_id=u.id WHERE m.workspace_id='maintenance-department' AND m.role=? AND m.state='active' AND u.enabled=1 ORDER BY u.email").bind(role).all();
    return {
      schemas: [SCHEMAS.group],
      id: role,
      displayName: roleLabels[role] || role,
      members: members.map(row => ({value: row.id, display: row.email, $ref: '/scim/v2/Users/' + row.id, type: 'User'})),
      meta: {resourceType: 'Group', location: '/scim/v2/Groups/' + role},
    };
  }

  // ---- request handling ----
  async handle({method, pathname, query = {}, body, authorization}) {
    const token = await this.authenticate(authorization);
    if (!token) throw new SCIMError(401, 'رمز تزويد SCIM غير صالح أو ملغى');
    const parts = String(pathname).replace(/^\/scim\/v2\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
    if (parts[0] === 'ServiceProviderConfig' && parts.length === 1) {
      if (method !== 'GET') throw new SCIMError(405, 'الطريقة غير مسموحة');
      return {body: {
        schemas: [SCHEMAS.service],
        documentationUri: '/docs/ENTERPRISE_0_51_0_AR.md',
        patch: {supported: true},
        bulk: {supported: false, maxOperations: 0, maxPayloadSize: 0},
        filter: {supported: true, maxResults: 200},
        changePassword: {supported: false},
        sort: {supported: false},
        etag: {supported: false},
        authenticationSchemes: [{type: 'oauthbearertoken', name: 'Bearer token', description: 'Owner-issued SCIM provisioning token', primary: true}],
      }};
    }
    if (parts[0] === 'ResourceTypes' && parts.length === 1) {
      return {body: {schemas: [SCHEMAS.list], totalResults: 2, Resources: [
        {id: 'User', name: 'User', endpoint: '/Users', schema: SCHEMAS.user, schemaExtensions: [{schema: SCHEMAS.aeroplan, required: false}]},
        {id: 'Group', name: 'Group', endpoint: '/Groups', schema: SCHEMAS.group},
      ]}};
    }
    if (parts[0] === 'Schemas' && parts.length === 1) {
      return {body: {schemas: [SCHEMAS.list], totalResults: 2, Resources: [
        {id: SCHEMAS.user, name: 'User', attributes: [{name: 'userName', type: 'string', multiValued: false, required: true, caseExact: false, mutability: 'immutable', returned: 'default', uniqueness: 'server'}]},
        {id: SCHEMAS.group, name: 'Group', attributes: []},
      ]}};
    }
    if (parts[0] === 'Users') {
      if (parts.length === 1 && method === 'GET') return {body: await this.#list(query)};
      if (parts.length === 1 && method === 'POST') return this.#create(body);
      if (parts.length === 2 && method === 'GET') {
        const user = await this.user(parts[1]);
        if (!user) throw new SCIMError(404, 'المستخدم غير موجود', 'notFound');
        return {body: user};
      }
      if (parts.length === 2 && method === 'PUT') return this.#replace(parts[1], body);
      if (parts.length === 2 && method === 'PATCH') return this.#patch(parts[1], body);
      if (parts.length === 2 && method === 'DELETE') { await this.#setActive(parts[1], false); return {status: 204}; }
      throw new SCIMError(405, 'الطريقة غير مسموحة');
    }
    if (parts[0] === 'Groups') {
      if (parts.length === 1 && method === 'GET') {
        const filter = userFilter(query.filter);
        const groups = await Promise.all(localRoles.map(role => this.group(role)));
        const rows = filter
          ? groups.filter(group => filter.key === 'externalId' ? group.id === filter.value : group.id === filter.value || (group.displayName || '').toLowerCase() === filter.value)
          : groups;
        return {body: {schemas: [SCHEMAS.list], totalResults: rows.length, startIndex: 1, itemsPerPage: rows.length, Resources: rows}};
      }
      if (parts.length === 2 && method === 'GET') {
        const group = await this.group(parts[1]);
        if (!group) throw new SCIMError(404, 'المجموعة غير موجودة', 'notFound');
        return {body: group};
      }
      throw new SCIMError(501, 'تعديل العضوية من المجموعات غير مدعوم؛ استخدم سمة الدور على المستخدم', 'mutability');
    }
    throw new SCIMError(404, 'مسار SCIM غير معروف', 'notFound');
  }

  async #list(query) {
    const filter = userFilter(query.filter);
    const startIndex = Math.max(1, Number(query.startIndex) || 1);
    const count = Math.min(200, Math.max(0, Number.isFinite(Number(query.count)) ? Number(query.count) : 100));
    let rows = await this.#all();
    if (filter) rows = rows.filter(user => filter.key === 'userName' ? user.userName.toLowerCase() === filter.value : filter.key === 'active' ? user.active === filter.value : user.id === filter.value);
    return {schemas: [SCHEMAS.list], totalResults: rows.length, startIndex, itemsPerPage: Math.min(count, Math.max(0, rows.length - startIndex + 1)), Resources: rows.slice(startIndex - 1, startIndex - 1 + count)};
  }

  #roleFrom(body, fallback) {
    const extension = body?.[SCHEMAS.aeroplan] || {};
    const role = extension.role ?? (Array.isArray(body?.groups) && body.groups.length === 1 ? body.groups[0]?.value : undefined);
    if (role === undefined || role === null || role === '') return fallback;
    if (!ROLE_SET.has(String(role))) throw new SCIMError(400, 'دور غير معروف: ' + role, 'invalidValue');
    return String(role);
  }

  #activeFrom(body, fallback) {
    return body?.active === undefined ? fallback : body.active === true;
  }

  async #create(body) {
    const userName = str(body?.userName, 'userName', 200).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(userName)) throw new SCIMError(400, 'userName يجب أن يكون بريدًا إلكترونيًا', 'invalidValue');
    if (await this.auth.externalFind(userName)) throw new SCIMError(409, 'المستخدم موجود مسبقًا', 'uniqueness');
    const name = String(body?.name?.formatted || body?.displayName || userName).trim().slice(0, 100) || userName;
    const role = this.#roleFrom(body, 'viewer');
    const created = await this.auth.externalProvision({email: userName, name, role, source: 'scim'});
    if (!this.#activeFrom(body, true)) await this.#setActive(created.id, false);
    return {status: 201, body: await this.user(created.id)};
  }

  async #replace(id, body) {
    const current = await this.auth.user(id);
    const member = await this.auth.membership(id);
    if (!current || !member) throw new SCIMError(404, 'المستخدم غير موجود', 'notFound');
    if (body?.userName !== undefined && String(body.userName).toLowerCase() !== current.email) throw new SCIMError(400, 'تغيير userName غير مدعوم؛ احذف الحساب وأنشئه من جديد', 'mutability');
    const name = body?.name?.formatted ?? body?.displayName;
    const role = this.#roleFrom(body, member.role);
    return {body: await this.#apply(id, {name, role, active: this.#activeFrom(body, undefined)})};
  }

  async #patch(id, body) {
    if (!body || !Array.isArray(body.Operations) || !body.Operations.length || body.Operations.length > 50) throw new SCIMError(400, 'طلب PATCH يتطلب عمليات بين 1 و50', 'invalidSyntax');
    const user = await this.auth.user(id), member = await this.auth.membership(id);
    if (!user || !member) throw new SCIMError(404, 'المستخدم غير موجود', 'notFound');
    const next = {name: undefined, role: undefined, active: undefined};
    for (const operation of body.Operations) {
      if (!operation || typeof operation !== 'object') throw new SCIMError(400, 'عملية PATCH غير صالحة', 'invalidSyntax');
      const op = String(operation.op || '').toLowerCase();
      if (!['add', 'replace', 'remove'].includes(op)) throw new SCIMError(400, 'عملية PATCH غير مدعومة: ' + operation.op, 'invalidSyntax');
      const path = String(operation.path || '').replace(/^urn:ietf:params:scim:schemas:core:2\.0:User:/i, '').replace(/^urn:aeroplan:params:scim:schemas:extension:2\.0:User:/i, '').replace(/^urn:ietf:params:scim:schemas:extension:enterprise:2\.0:User:/i, '');
      if (!path) {
        if (op === 'remove') throw new SCIMError(400, 'إزالة بلا مسار غير مدعومة', 'noTarget');
        const value = operation.value;
        if (!value || typeof value !== 'object') throw new SCIMError(400, 'قيمة PATCH غير صالحة', 'invalidValue');
        if (value.active !== undefined) next.active = this.#activeFrom(value, undefined);
        if (value.name?.formatted !== undefined || value.displayName !== undefined) next.name = value.name?.formatted ?? value.displayName;
        if (value[SCHEMAS.aeroplan]?.role !== undefined) next.role = this.#roleFrom(value, undefined);
        continue;
      }
      if (path.toLowerCase() === 'active') { next.active = op !== 'remove' && (operation.value === true || operation.value === 'true'); continue; }
      if (path.toLowerCase() === 'name.formatted' || path.toLowerCase() === 'displayname') {
        if (op === 'remove') throw new SCIMError(400, 'لا يمكن حذف اسم المستخدم', 'noTarget');
        next.name = str(operation.value, 'name.formatted', 100);
        continue;
      }
      if (path.toLowerCase() === 'role' || path.toLowerCase() === 'groups') {
        if (op === 'remove') throw new SCIMError(400, 'لا يمكن حذف الدور؛ عيّن دورًا آخر', 'noTarget');
        const value = path.toLowerCase() === 'groups' && Array.isArray(operation.value) ? {groups: operation.value} : operation.value;
        next.role = path.toLowerCase() === 'groups' ? this.#roleFrom({groups: Array.isArray(value?.groups) ? value.groups : []}, undefined) : this.#roleFrom({[SCHEMAS.aeroplan]: {role: value}}, undefined);
        continue;
      }
      throw new SCIMError(400, 'مسار PATCH غير مدعوم: ' + operation.path, 'invalidPath');
    }
    return {body: await this.#apply(id, next)};
  }

  async #apply(id, change) {
    if (change.name !== undefined) await this.auth.externalRename(id, change.name);
    if (change.role !== undefined) await this.auth.externalSetRole(id, change.role);
    if (change.active !== undefined) await this.#setActive(id, change.active);
    return this.user(id);
  }

  async #setActive(id, active) {
    await this.auth.externalSetState(id, !!active);
  }
}

export {SCHEMAS, CONTENT};
