-- 0.74.0 — AD compliance audit history (append-only).

CREATE TRIGGER IF NOT EXISTS trg_ad_compliance_history_immutable_update
BEFORE UPDATE ON extension_items
FOR EACH ROW
WHEN OLD.kind = 'ad_compliance_history'
BEGIN
  SELECT RAISE(ABORT, 'ad_compliance_history is append-only');
END;

CREATE TRIGGER IF NOT EXISTS trg_ad_compliance_history_immutable_delete
BEFORE DELETE ON extension_items
FOR EACH ROW
WHEN OLD.kind = 'ad_compliance_history'
BEGIN
  SELECT RAISE(ABORT, 'ad_compliance_history is append-only');
END;
