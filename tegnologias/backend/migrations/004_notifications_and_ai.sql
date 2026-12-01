ALTER TABLE outbox_events
  ADD COLUMN locked_until TIMESTAMPTZ,
  ADD COLUMN next_retry_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN terminal_status TEXT,
  ADD COLUMN last_error TEXT,
  ADD CONSTRAINT outbox_events_terminal_status_check
    CHECK (terminal_status IS NULL OR terminal_status IN ('DEAD'));

DROP INDEX outbox_events_pending_idx;
CREATE INDEX outbox_events_pending_idx
  ON outbox_events (next_retry_at, created_at)
  WHERE processed_at IS NULL AND terminal_status IS NULL;

CREATE TABLE user_notifications (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event_id UUID REFERENCES outbox_events(id) ON DELETE SET NULL,
  notification_type TEXT NOT NULL CHECK (notification_type IN ('TRANSACTION_STATUS', 'RISK_ADVISORY')),
  title VARCHAR(120) NOT NULL,
  body VARCHAR(500) NOT NULL,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  read_at TIMESTAMPTZ,
  UNIQUE (user_id, event_id, notification_type)
);

CREATE INDEX user_notifications_unread_idx
  ON user_notifications (user_id, created_at DESC)
  WHERE read_at IS NULL;

CREATE TABLE ai_risk_assessments (
  id UUID PRIMARY KEY,
  event_id UUID NOT NULL REFERENCES outbox_events(id) ON DELETE CASCADE,
  analyzer_version VARCHAR(80) NOT NULL,
  risk_level TEXT NOT NULL CHECK (risk_level IN ('LOW', 'REVIEW')),
  reason_codes JSONB NOT NULL DEFAULT '[]'::jsonb,
  explanation VARCHAR(500) NOT NULL,
  model_version VARCHAR(120) NOT NULL,
  reviewed_at TIMESTAMPTZ,
  review_status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (review_status IN ('PENDING', 'REVIEWED', 'DISMISSED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (event_id, analyzer_version)
);

CREATE INDEX ai_risk_assessments_pending_idx
  ON ai_risk_assessments (created_at)
  WHERE review_status = 'PENDING';
