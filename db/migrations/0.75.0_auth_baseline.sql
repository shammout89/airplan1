-- F-09 baseline for self-host auth and security tables.
-- The statements are idempotent so existing databases keep their rows and schema.
CREATE TABLE IF NOT EXISTS _local_users(id TEXT PRIMARY KEY,email TEXT NOT NULL UNIQUE,name TEXT NOT NULL,password TEXT,enabled INTEGER NOT NULL DEFAULT 1,created TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS _local_auth_meta(key TEXT PRIMARY KEY,value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS _local_sessions(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL,expires INTEGER NOT NULL,created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS _local_enrollment(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL,expires INTEGER NOT NULL,created_by TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS _local_login_limits(key TEXT PRIMARY KEY,failures INTEGER NOT NULL,window_start INTEGER NOT NULL,blocked_until INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS _local_auth_audit(id TEXT PRIMARY KEY,actor TEXT NOT NULL,action TEXT NOT NULL,target TEXT NOT NULL,created TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS _local_mfa(user_id TEXT PRIMARY KEY,secret TEXT NOT NULL,enabled INTEGER NOT NULL DEFAULT 0,last_step INTEGER NOT NULL DEFAULT -1,pending_expires INTEGER,recovery TEXT NOT NULL DEFAULT '[]');
CREATE TABLE IF NOT EXISTS _local_sso(id INTEGER PRIMARY KEY CHECK (id=1),enabled INTEGER NOT NULL,issuer TEXT,client_id TEXT,secret TEXT,domains TEXT NOT NULL DEFAULT '[]',default_role TEXT NOT NULL,role_map TEXT NOT NULL DEFAULT '{}',updated TEXT,updated_by TEXT);
CREATE TABLE IF NOT EXISTS _local_sso_state(state_hash TEXT PRIMARY KEY,nonce TEXT NOT NULL,verifier TEXT NOT NULL,return_to TEXT,created INTEGER NOT NULL,expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS _local_scim_tokens(id TEXT PRIMARY KEY,name TEXT NOT NULL,token_hash TEXT NOT NULL UNIQUE,created_by TEXT NOT NULL,created TEXT NOT NULL,revoked TEXT,last_used TEXT);
CREATE INDEX IF NOT EXISTS _local_scim_tokens_hash ON _local_scim_tokens(token_hash);
