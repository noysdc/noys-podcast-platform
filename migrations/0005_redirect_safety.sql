-- Every redirect created by the admin workflow must begin inactive.
-- Activation is a separate, audited operation after typed Telegram confirmation.
CREATE TRIGGER IF NOT EXISTS redirects_must_start_inactive
BEFORE INSERT ON redirects
WHEN NEW.is_active <> 0
BEGIN
  SELECT RAISE(ABORT, 'New redirect rules must start inactive');
END;

CREATE INDEX IF NOT EXISTS idx_redirect_audit_created
ON redirect_audit(created_at DESC);
