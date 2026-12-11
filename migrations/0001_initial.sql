-- Private inbox messages and published Q&A.
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  question TEXT NOT NULL CHECK(length(question) BETWEEN 10 AND 2000),
  answer TEXT CHECK(answer IS NULL OR length(answer) BETWEEN 2 AND 5000),
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'answered', 'published')),
  sender_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT,
  published_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_messages_sender_created
  ON messages(sender_hash, created_at);

CREATE INDEX IF NOT EXISTS idx_messages_status_published
  ON messages(status, published_at DESC);

CREATE INDEX IF NOT EXISTS idx_messages_expiration
  ON messages(status, created_at);
