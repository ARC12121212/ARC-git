-- Preserve both saved browser registrations, but allow just one verified session.
-- The existing owner exemption is unchanged. Keep the latest usable session only.
DELETE FROM review_sessions
WHERE token_hash IN (
 SELECT token_hash FROM (
  SELECT s.token_hash, ROW_NUMBER() OVER (
   PARTITION BY s.request_id ORDER BY
   CASE WHEN s.expires_at>unixepoch() AND s.pin_locked=0 THEN 0 ELSE 1 END,
   s.issued_at DESC,s.rowid DESC
  ) AS sign_in_order
  FROM review_sessions s JOIN access_requests a ON a.id=s.request_id
  WHERE s.verified_at IS NOT NULL AND lower(a.email)<>'kennethalbaran15@gmail.com'
 ) WHERE sign_in_order>1
);
--> statement-breakpoint
DROP TRIGGER arc_one_active_signin_insert;
--> statement-breakpoint
DROP TRIGGER arc_one_active_signin_verify;
--> statement-breakpoint
CREATE TRIGGER arc_one_active_signin_insert AFTER INSERT ON review_sessions
WHEN NEW.verified_at IS NOT NULL AND EXISTS (
 SELECT 1 FROM access_requests WHERE id=NEW.request_id AND lower(email)<>'kennethalbaran15@gmail.com'
)
BEGIN
 DELETE FROM review_sessions WHERE request_id=NEW.request_id AND verified_at IS NOT NULL AND token_hash<>NEW.token_hash;
END;
--> statement-breakpoint
CREATE TRIGGER arc_one_active_signin_verify AFTER UPDATE OF verified_at ON review_sessions
WHEN OLD.verified_at IS NULL AND NEW.verified_at IS NOT NULL AND EXISTS (
 SELECT 1 FROM access_requests WHERE id=NEW.request_id AND lower(email)<>'kennethalbaran15@gmail.com'
)
BEGIN
 DELETE FROM review_sessions WHERE request_id=NEW.request_id AND verified_at IS NOT NULL AND token_hash<>NEW.token_hash;
END;
