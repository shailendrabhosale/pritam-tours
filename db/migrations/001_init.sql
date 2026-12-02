-- 001_init.sql — Pritam Tours enquiry log (master prompt §8.7).
-- Idempotent: safe to re-import through phpMyAdmin. Works on MariaDB and MySQL.
-- created_at is stored in UTC; business-date logic runs in Asia/Kolkata in the app.

CREATE TABLE IF NOT EXISTS enquiries (
  id               BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  client_uuid      CHAR(36)         NOT NULL,
  ref              CHAR(11)         NOT NULL,
  created_at       DATETIME         NOT NULL,              -- UTC
  trip_type        VARCHAR(16)      NOT NULL,
  customer_name    VARCHAR(100)     NOT NULL,
  mobile           CHAR(10)         NOT NULL,
  pickup_location  VARCHAR(120)     NOT NULL,
  destination_id   VARCHAR(40)      NULL,
  destination_text VARCHAR(120)     NULL,
  places_to_visit  VARCHAR(500)     NULL,
  pickup_date      DATE             NOT NULL,
  pickup_time      TIME             NOT NULL,
  return_date      DATE             NULL,
  passengers       TINYINT UNSIGNED NOT NULL,
  vehicle_pref     VARCHAR(16)      NOT NULL DEFAULT 'suggest',
  package_ids      VARCHAR(1000)    NULL,                  -- JSON array text
  notes            VARCHAR(500)     NULL,
  utm_source       VARCHAR(100)     NULL,
  utm_medium       VARCHAR(100)     NULL,
  utm_campaign     VARCHAR(100)     NULL,
  page_path        VARCHAR(200)     NULL,
  cta              VARCHAR(32)      NULL,                  -- D4 placement whitelist; NULL if unknown
  ip_hash          BINARY(32)       NOT NULL,
  user_agent       VARCHAR(255)     NULL,
  email_status     VARCHAR(12)      NOT NULL DEFAULT 'pending',  -- pending|sent|failed|skipped
  email_attempts   TINYINT UNSIGNED NOT NULL DEFAULT 0,
  status           VARCHAR(12)      NOT NULL DEFAULT 'new',      -- new|contacted|quoted|won|lost|spam (owner edits in phpMyAdmin)
  UNIQUE KEY uq_client_uuid (client_uuid),
  KEY ix_created (created_at),
  KEY ix_mobile_created (mobile, created_at),
  KEY ix_ref (ref),
  KEY ix_email_retry (email_status, email_attempts, created_at),
  KEY ix_cta_created (cta, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS rate_limits (
  bucket     BINARY(32)        NOT NULL PRIMARY KEY,
  hits       SMALLINT UNSIGNED NOT NULL,
  expires_at DATETIME          NOT NULL,
  KEY ix_expires (expires_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS schema_migrations (
  version VARCHAR(32) NOT NULL PRIMARY KEY,
  applied_at DATETIME NOT NULL
) ENGINE=InnoDB;

INSERT IGNORE INTO schema_migrations (version, applied_at) VALUES ('001', UTC_TIMESTAMP());
