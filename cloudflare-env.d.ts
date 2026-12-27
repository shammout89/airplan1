declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    BUCKET?: R2Bucket;
    BACKUP_SERVICE_TOKEN?: string;
    AUTH_PROVIDER?: string;
    AEROPLAN_OWNER_EMAIL?: string;
    AEROPLAN_WORKSPACE_ID?: string;
    AEROPLAN_D1_PREVIEW_ACK?: string;
    AEROPLAN_TRUSTED_IDENTITY_SOURCE?: string;
  }
}
