CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  phone TEXT NOT NULL UNIQUE,
  searches_used INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS otp_challenges (
  id TEXT PRIMARY KEY,
  phone TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  superseded INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS searches (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  topic TEXT NOT NULL,
  status TEXT NOT NULL,
  stage TEXT,
  hashtags TEXT,
  brief TEXT,
  error TEXT,
  idempotency_key TEXT NOT NULL,
  quota_refunded INTEGER NOT NULL DEFAULT 0,
  tier TEXT NOT NULL DEFAULT 'free' CHECK (tier IN ('free', 'paid')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (user_id, idempotency_key)
);

CREATE TABLE IF NOT EXISTS reels (
  id TEXT PRIMARY KEY,
  search_id TEXT NOT NULL,
  rank INTEGER NOT NULL,
  url TEXT NOT NULL,
  image_name TEXT,
  caption TEXT,
  title TEXT,
  owner TEXT,
  tag TEXT,
  views INTEGER NOT NULL,
  likes INTEGER NOT NULL,
  comments INTEGER NOT NULL,
  published_on TEXT,
  virality_score REAL NOT NULL,
  analysis TEXT
);

CREATE INDEX IF NOT EXISTS idx_otp_phone_created ON otp_challenges (phone, created_at);
CREATE INDEX IF NOT EXISTS idx_searches_user_created ON searches (user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_reels_search_rank ON reels (search_id, rank);

CREATE TABLE IF NOT EXISTS purchases (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  plan_id TEXT NOT NULL,
  credits INTEGER NOT NULL CHECK (credits > 0),
  amount_toman INTEGER NOT NULL CHECK (amount_toman >= 0),
  provider TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewing', 'paid', 'cancelled')),
  idempotency_key TEXT NOT NULL,
  provider_reference TEXT UNIQUE,
  receipt_name TEXT,
  receipt_uploaded_at TEXT,
  created_at TEXT NOT NULL,
  paid_at TEXT,
  UNIQUE (user_id, idempotency_key)
);
CREATE INDEX IF NOT EXISTS idx_purchases_user_status ON purchases (user_id, status);
