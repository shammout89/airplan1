import {constants,createCipheriv,createDecipheriv,createHash,createPublicKey,randomBytes,randomUUID,verify as cryptoVerify} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {localRoles} from './auth.mjs';

// Enterprise single sign-on (OpenID Connect Authorization Code + PKCE).
// Only the identity provider's signed ID token creates a session; the browser
// never supplies a user id, role or email that is trusted on its own.
// SAML is intentionally not implemented here: verifying an XML-DSig assertion
// needs a vetted XML canonicalisation implementation, and a hand-written one
// could only be verified against itself. See docs/ENTERPRISE_0_51_0_AR.md.

const DAY = 86400000;
const STATE_TTL = 10 * 60 * 1000;
const CACHE_TTL = 5 * 60 * 1000;
const MAX_TOKEN_BYTES = 20000;
const ROLE_SET = new Set(localRoles);
const hash = value => createHash('sha256').update(String(value)).digest('hex');

function text(value, label, max = 200, required = true) {
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) throw Error('تحقق من ' + label);
  return value.trim();
}

function target(value, label) {
  let url;
  try { url = new URL(String(value)); } catch { throw Error('تحقق من ' + label + ' كعنوان كامل'); }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.hash) throw Error('عنوان ' + label + ' غير صالح');
  // Plain HTTP is accepted only for a loopback identity provider used in local tests.
  if (url.protocol === 'http:' && !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) throw Error('يجب أن يستخدم ' + label + ' HTTPS');
  return url;
}

const emailShape = value => typeof value === 'string' && value.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && !/[\u0000-\u0020<>"'\\]/.test(value);

function roleMapOf(raw) {
  const map = {};
  if (raw === undefined || raw === null || raw === '') return map;
  let value = raw;
  if (typeof raw === 'string') {
    try { value = JSON.parse(raw); } catch { throw Error('خريطة الأدوار غير صالحة'); }
  }
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).length > 50) throw Error('خريطة الأدوار غير صالحة');
  for (const [group, role] of Object.entries(value)) {
    if (!group.trim() || group.length > 120 || !ROLE_SET.has(String(role))) throw Error('خريطة الأدوار تحتوي مجموعة أو دورًا غير صالح');
    map[group.trim()] = String(role);
  }
  return map;
}

export class SSOStore {
  constructor(db, options = {}) {
    this.db = db;
    this.dataDir = options.dataDir;
    this.fetch = options.fetch || globalThis.fetch;
    this.now = options.now || Date.now;
    this.cache = { discovery: null, jwks: null };
    }

  async init() {
    await this.db.exec(`CREATE TABLE IF NOT EXISTS _local_sso(id INTEGER PRIMARY KEY CHECK (id=1),enabled INTEGER NOT NULL,issuer TEXT,client_id TEXT,secret TEXT,domains TEXT NOT NULL DEFAULT '[]',default_role TEXT NOT NULL,role_map TEXT NOT NULL DEFAULT '{}',updated TEXT,updated_by TEXT);
CREATE TABLE IF NOT EXISTS _local_sso_state(state_hash TEXT PRIMARY KEY,nonce TEXT NOT NULL,verifier TEXT NOT NULL,return_to TEXT,created INTEGER NOT NULL,expires INTEGER NOT NULL);`);
    await this.db.prepare('DELETE FROM _local_sso_state WHERE expires<=?').bind(this.now()).run();

  }

  // The client secret is sealed with a key that only the server data directory holds.
  async key() {
    if (this.sealed) return this.sealed;
    if (!this.dataDir) throw Error('دليل بيانات الخادم مطلوب لتخزين سر الدخول الموحّد');
    const file = path.join(this.dataDir, 'sso.key');
    await mkdir(this.dataDir, {recursive: true, mode: 0o700});
    let bytes;
    try { bytes = await readFile(file); }
    catch {
      bytes = randomBytes(32);
      await writeFile(file, bytes, {mode: 0o600, flag: 'wx'});
    }
    if (bytes.length !== 32) throw Error('ملف مفتاح الدخول الموحّد غير صالح');
    return (this.sealed = bytes);
  }

  async seal(plain) {
    const iv = randomBytes(12), cipher = createCipheriv('aes-256-gcm', await this.key(), iv);
    const body = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
    return 'v1:' + iv.toString('hex') + ':' + cipher.getAuthTag().toString('hex') + ':' + body.toString('hex');
  }

  async open(value) {
    const [version, iv, tag, body] = String(value || '').split(':');
    if (version !== 'v1' || !/^[a-f0-9]{24}$/.test(iv || '') || !/^[a-f0-9]{32}$/.test(tag || '') || !/^[a-f0-9]+$/.test(body || '')) throw Error('سر عميل الدخول الموحّد غير صالح');
    const decipher = createDecipheriv('aes-256-gcm', await this.key(), Buffer.from(iv, 'hex'));
    decipher.setAuthTag(Buffer.from(tag, 'hex'));
    return Buffer.concat([decipher.update(Buffer.from(body, 'hex')), decipher.final()]).toString('utf8');
  }

  async #row() { return await this.db.prepare('SELECT * FROM _local_sso WHERE id=1').first(); }

  async config() {
    const row = await this.#row();
    if (!row) return {configured: false, enabled: false, issuer: '', clientId: '', domains: [], defaultRole: 'viewer', roleMap: {}, hasSecret: false, updated: null, updatedBy: null};
    return {
      configured: true,
      enabled: !!row.enabled,
      issuer: row.issuer || '',
      clientId: row.client_id || '',
      domains: JSON.parse(row.domains || '[]'),
      defaultRole: row.default_role,
      roleMap: JSON.parse(row.role_map || '{}'),
      hasSecret: !!row.secret,
      updated: row.updated,
      updatedBy: row.updated_by,
    };
  }

  async configure(actor, input) {
    if (!actor?.id) throw Error('إعداد الدخول الموحّد يتطلب مديرًا مسجلًا');
    const enabled = input.enabled === true || input.enabled === 'true' || input.enabled === '1' || input.enabled === 'on';
    const issuer = input.issuer ? target(input.issuer, 'مُصدر الهوية').href.replace(/\/$/, '') : '';
    const clientId = input.clientId ? text(input.clientId, 'معرّف العميل', 200) : '';
    if (clientId && !/^[A-Za-z0-9._~+/=-]+$/.test(clientId)) throw Error('معرّف العميل غير صالح');
    const domains = Array.isArray(input.domains) ? input.domains : String(input.domains || '').split(/[\s,]+/).filter(Boolean);
    if (domains.length > 20) throw Error('لا يزيد عدد النطاقات المسموحة عن 20');
    const normalized = [...new Set(domains.map(value => text(String(value).toLowerCase().replace(/^@/, ''), 'نطاق البريد', 120).toLowerCase()))];
    if (normalized.some(value => !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(value))) throw Error('نطاق بريد غير صالح');
    const defaultRole = String(input.defaultRole || 'viewer');
    if (!ROLE_SET.has(defaultRole)) throw Error('الدور الافتراضي غير صالح');
    const roleMap = roleMapOf(input.roleMap);
    const existing = await this.#row();
    let secret = existing?.secret || '';
    const supplied = typeof input.clientSecret === 'string' ? input.clientSecret.trim() : '';
    if (supplied) secret = await this.seal(supplied);
    if (input.clearSecret === true || input.clearSecret === 'true') secret = '';
    if (enabled && (!issuer || !clientId || !secret)) throw Error('لتفعيل الدخول الموحّد: أدخل المُصدر ومعرّف العميل وسر العميل');
    const now = new Date(this.now()).toISOString();
    await this.db.prepare('INSERT INTO _local_sso(id,enabled,issuer,client_id,secret,domains,default_role,role_map,updated,updated_by) VALUES(1,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET enabled=excluded.enabled,issuer=excluded.issuer,client_id=excluded.client_id,secret=excluded.secret,domains=excluded.domains,default_role=excluded.default_role,role_map=excluded.role_map,updated=excluded.updated,updated_by=excluded.updated_by')
      .bind(enabled ? 1 : 0, issuer, clientId, secret, JSON.stringify(normalized), defaultRole, JSON.stringify(roleMap), now, actor.id).run();
    this.cache = {discovery: null, jwks: null};
    await this.audit(actor.id, 'sso-config', enabled ? 'sso-enabled' : 'sso-disabled');
    return await this.config();
  }

  async audit(actor, action, target) {
    const db = this.db;
    if (db && typeof db.prepare === 'function' && await db.prepare("SELECT 1 FROM sqlite_master WHERE name='_local_auth_audit'").first()) {
      await db.prepare('INSERT INTO _local_auth_audit VALUES(?,?,?,?,?)').bind(randomUUID(), String(actor || 'system'), action, String(target || ''), new Date(this.now()).toISOString()).run();
    }
  }

  async request(url, init = {}) {
    const response = await this.fetch(url, {...init, redirect: 'error', signal: AbortSignal.timeout(8000)});
    return response;
  }

  async document(url, label) {
    const response = await this.request(url, {headers: {Accept: 'application/json'}});
    if (!response.ok) throw Error('تعذر قراءة ' + label + ' من مزود الهوية');
    const body = await response.text();
    if (Buffer.byteLength(body) > 512 * 1024) throw Error('استجابة ' + label + ' كبيرة');
    try { return JSON.parse(body); } catch { throw Error('استجابة ' + label + ' غير صالحة'); }
  }

  async discovery() {
    const config = await this.config();
    if (!config.configured || !config.issuer) throw Error('لم يُعد الدخول الموحّد بعد');
    if (this.cache.discovery && this.cache.discovery.expires > this.now()) return this.cache.discovery.value;
    const document = await this.document(config.issuer + '/.well-known/openid-configuration', 'بيانات الاكتشاف');
    if (document.issuer !== config.issuer) throw Error('مُصدر بيانات الاكتشاف لا يطابق الإعداد');
    const authorize = target(document.authorization_endpoint, 'مسار التفويض').href;
    const token = target(document.token_endpoint, 'مسار الرمز').href;
    const jwks = target(document.jwks_uri, 'مسار المفاتيح').href;
    const algorithms = Array.isArray(document.id_token_signing_alg_values_supported) ? document.id_token_signing_alg_values_supported : ['RS256'];
    if (!algorithms.includes('RS256') && !algorithms.includes('ES256')) throw Error('مزود الهوية لا يدعم توقيعًا مقبولًا (RS256 أو ES256)');
    const value = {issuer: document.issuer, authorization_endpoint: authorize, token_endpoint: token, jwks_uri: jwks};
    this.cache.discovery = {expires: this.now() + CACHE_TTL, value};
    return value;
  }

  redirectURI() {
    if (!this.publicOrigin) throw Error('عنوان النظام العام مطلوب للدخول الموحّد');
    return String(this.publicOrigin).replace(/\/$/, '') + '/auth/sso/callback';
  }

  async begin(returnTo = '/') {
    const config = await this.config();
    if (!config.configured) throw Error('لم يُعد الدخول الموحّد بعد');
    if (!config.enabled) throw Error('الدخول الموحّد غير مفعّل');
    const points = await this.discovery();
    const state = randomBytes(32).toString('base64url');
    const nonce = randomBytes(32).toString('base64url');
    const verifier = randomBytes(48).toString('base64url');
    const challenge = createHash('sha256').update(verifier).digest('base64url');
    const safeReturn = typeof returnTo === 'string' && returnTo.startsWith('/') && !returnTo.startsWith('//') ? returnTo.slice(0, 500) : '/';
    const now = this.now();
    await this.db.prepare('DELETE FROM _local_sso_state WHERE expires<=?').bind(now).run();
    await this.db.prepare('INSERT INTO _local_sso_state VALUES(?,?,?,?,?,?)').bind(hash(state), nonce, verifier, safeReturn, now, now + STATE_TTL).run();
    const url = new URL(points.authorization_endpoint);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('client_id', config.clientId);
    url.searchParams.set('redirect_uri', this.redirectURI());
    url.searchParams.set('scope', 'openid email profile');
    url.searchParams.set('state', state);
    url.searchParams.set('nonce', nonce);
    url.searchParams.set('code_challenge', challenge);
    url.searchParams.set('code_challenge_method', 'S256');
    url.searchParams.set('prompt', 'select_account');
    return {url: url.href, state};
  }

  #keys(document) {
    const keys = document.keys;
    if (!Array.isArray(keys) || keys.length > 50) throw Error('مجموعة مفاتيح مزود الهوية غير صالحة');
    return keys;
  }

  async signingKey(kid) {
    const points = await this.discovery();
    const cached = this.cache.jwks;
    if (cached && cached.expires > this.now() && (!kid || cached.keys.some(key => key.kid === kid))) return cached.keys;
    const document = await this.document(points.jwks_uri, 'مفاتيح التوقيع');
    const keys = this.#keys(document).filter(key => key && (key.kty === 'RSA' || key.kty === 'EC'));
    if (!keys.length) throw Error('لا توجد مفاتيح توقيع مقبولة لدى مزود الهوية');
    this.cache.jwks = {expires: this.now() + CACHE_TTL, keys};
    return keys;
  }

  async verifyIdToken(idToken, nonce) {
    const config = await this.config();
    if (typeof idToken !== 'string' || !idToken || Buffer.byteLength(idToken) > MAX_TOKEN_BYTES) throw Error('رمز الهوية غير صالح');
    const parts = idToken.split('.');
    if (parts.length !== 3) throw Error('رمز الهوية غير صالح');
    let header, claims;
    try {
      header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
      claims = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    } catch { throw Error('رمز الهوية غير صالح'); }
    if (!header || !claims || typeof header !== 'object' || typeof claims !== 'object') throw Error('رمز الهوية غير صالح');
    if (header.alg !== 'RS256' && header.alg !== 'ES256') throw Error('خوارزمية توقيع رمز الهوية غير مقبولة');
    if (header.crit) throw Error('رمز الهوية يستخدم امتدادًا غير مدعوم');
    if (typeof header.kid !== 'string' || !header.kid) throw Error('رمز الهوية بلا معرّف مفتاح');
    const keys = await this.signingKey(header.kid);
    const jwk = keys.find(key => key.kid === header.kid);
    if (!jwk || (header.alg === 'RS256' && jwk.kty !== 'RSA') || (header.alg === 'ES256' && (jwk.kty !== 'EC' || jwk.crv !== 'P-256'))) throw Error('مفتاح توقيع رمز الهوية غير معروف');
    if (jwk.use && jwk.use !== 'sig') throw Error('مفتاح التوقيع غير مخصص للتوقيع');
    if (jwk.alg && jwk.alg !== header.alg) throw Error('خوارزمية المفتاح لا تطابق الرمز');
    let publicKey;
    try { publicKey = createPublicKey({key: {kty: jwk.kty, n: jwk.n, e: jwk.e, crv: jwk.crv, x: jwk.x, y: jwk.y}, format: 'jwk'}); }
    catch { throw Error('تعذر قراءة مفتاح مزود الهوية'); }
    const signed = Buffer.from(parts[0] + '.' + parts[1]);
    const signature = Buffer.from(parts[2], 'base64url');
    const valid = header.alg === 'RS256'
      ? cryptoVerify('RSA-SHA256', signed, {key: publicKey, padding: constants.RSA_PKCS1_PADDING}, signature)
      : cryptoVerify('sha256', signed, {key: publicKey, dsaEncoding: 'ieee-p1363'}, signature);
    if (!valid) throw Error('توقيع رمز الهوية غير صحيح');
    const now = this.now();
    if (claims.iss !== config.issuer) throw Error('مُصدر رمز الهوية لا يطابق الإعداد');
    const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    if (audiences.some(value => typeof value !== 'string') || !audiences.includes(config.clientId)) throw Error('جمهور رمز الهوية لا يطابق معرّف العميل');
    if (audiences.length > 1 && claims.azp !== config.clientId) throw Error('مُصرح رمز الهوية غير مطابق');
    if (claims.azp !== undefined && claims.azp !== config.clientId) throw Error('مُصرح رمز الهوية غير مطابق');
    if (typeof claims.exp !== 'number' || claims.exp * 1000 <= now - 60000) throw Error('انتهت صلاحية رمز الهوية');
    if (typeof claims.iat !== 'number' || claims.iat * 1000 > now + 120000) throw Error('وقت إصدار رمز الهوية غير صالح');
    if (claims.nbf !== undefined && (typeof claims.nbf !== 'number' || claims.nbf * 1000 > now + 60000)) throw Error('رمز الهوية غير سارٍ بعد');
    if (typeof nonce !== 'string' || claims.nonce !== nonce) throw Error('nonce رمز الهوية غير مطابق');
    if (typeof claims.sub !== 'string' || !claims.sub || claims.sub.length > 255) throw Error('هوية المستخدم في الرمز غير صالحة');
    if (!emailShape(claims.email)) throw Error('مزود الهوية لم يرسل بريدًا إلكترونيًا صالحًا');
    if (claims.email_verified === false) throw Error('بريد مزود الهوية غير موثق');
    return {
      subject: claims.sub,
      email: claims.email.trim().toLowerCase(),
      name: typeof claims.name === 'string' ? claims.name.trim().slice(0, 100) : claims.email.trim().toLowerCase(),
      groups: Array.isArray(claims.groups) ? claims.groups.filter(value => typeof value === 'string').slice(0, 200) : [],
    };
  }

  async roleFor(groups) {
    const config = await this.config();
    for (const group of groups) if (Object.hasOwn(config.roleMap, group)) return config.roleMap[group];
    return config.defaultRole;
  }

  // Exchanges the authorization code, verifies the signed identity, and returns
  // a decision the caller turns into a session. The state row is consumed once.
  async complete({code, state, expectedState}) {
    const config = await this.config();
    if (!config.enabled) throw Error('الدخول الموحّد غير مفعّل');
    if (typeof code !== 'string' || !code || code.length > 4096) throw Error('رمز التفويض غير صالح');
    if (typeof state !== 'string' || !/^[A-Za-z0-9_-]{20,100}$/.test(state)) throw Error('حالة التفويض غير صالحة');
    if (typeof expectedState !== 'string' || state !== expectedState) throw Error('حالة التفويض لا تطابق الطلب');
    const now = this.now();
    const row = await this.db.prepare('SELECT * FROM _local_sso_state WHERE state_hash=? AND expires>?').bind(hash(state), now).first();
    if (!row) throw Error('انتهت جلسة الدخول الموحّد؛ أعد المحاولة');
    await this.db.prepare('DELETE FROM _local_sso_state WHERE state_hash=?').bind(hash(state)).run();
    const points = await this.discovery();
    const secret = await this.open((await this.#row()).secret);
    const response = await this.request(points.token_endpoint, {
      method: 'POST',
      headers: {'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json'},
      body: new URLSearchParams({grant_type: 'authorization_code', code, redirect_uri: this.redirectURI(), client_id: config.clientId, client_secret: secret, code_verifier: row.verifier}).toString(),
    });
    if (!response.ok) throw Error('رفض مزود الهوية رمز التفويض');
    const body = await response.text();
    if (Buffer.byteLength(body) > 1024 * 1024) throw Error('استجابة رمز الهوية كبيرة');
    let tokens;
    try { tokens = JSON.parse(body); } catch { throw Error('استجابة مزود الهوية غير صالحة'); }
    const identity = await this.verifyIdToken(tokens?.id_token, row.nonce);
    const domain = identity.email.slice(identity.email.lastIndexOf('@') + 1);
    if (config.domains.length && !config.domains.includes(domain)) throw Error('نطاق بريدك غير مسموح للدخول الموحّد');
    return {...identity, role: await this.roleFor(identity.groups), returnTo: row.return_to || '/'};
  }
}
