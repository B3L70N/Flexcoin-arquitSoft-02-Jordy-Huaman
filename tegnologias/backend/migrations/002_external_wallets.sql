CREATE TABLE user_wallets (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id),
  chain_id BIGINT NOT NULL CHECK (chain_id IN (137, 80002)),
  address TEXT NOT NULL CHECK (address ~ '^0x[a-fA-F0-9]{40}$'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (chain_id, address)
);

CREATE INDEX user_wallets_user_created_idx
  ON user_wallets (user_id, created_at DESC);

CREATE TABLE wallet_nonces (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id),
  chain_id BIGINT NOT NULL CHECK (chain_id IN (137, 80002)),
  address TEXT NOT NULL CHECK (address ~ '^0x[a-fA-F0-9]{40}$'),
  message TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX wallet_nonces_user_created_idx
  ON wallet_nonces (user_id, created_at DESC);

CREATE INDEX wallet_nonces_pending_expiry_idx
  ON wallet_nonces (expires_at)
  WHERE consumed_at IS NULL;

CREATE TABLE saved_addresses (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id),
  chain_id BIGINT NOT NULL CHECK (chain_id IN (137, 80002)),
  address TEXT NOT NULL CHECK (address ~ '^0x[a-fA-F0-9]{40}$'),
  label VARCHAR(60) NOT NULL CHECK (length(trim(label)) BETWEEN 1 AND 60),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, chain_id, address)
);

CREATE INDEX saved_addresses_user_created_idx
  ON saved_addresses (user_id, created_at DESC);

CREATE TABLE onchain_transactions (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id),
  chain_id BIGINT NOT NULL CHECK (chain_id IN (137, 80002)),
  tx_hash TEXT NOT NULL CHECK (tx_hash ~ '^0x[a-fA-F0-9]{64}$'),
  direction TEXT NOT NULL CHECK (direction IN ('SEND', 'RECEIVE')),
  token_contract TEXT NOT NULL CHECK (token_contract ~ '^0x[a-fA-F0-9]{40}$'),
  from_address TEXT NOT NULL CHECK (from_address ~ '^0x[a-fA-F0-9]{40}$'),
  to_address TEXT NOT NULL CHECK (to_address ~ '^0x[a-fA-F0-9]{40}$'),
  amount_base_units NUMERIC(78, 0) NOT NULL CHECK (amount_base_units > 0),
  decimals SMALLINT NOT NULL CHECK (decimals BETWEEN 0 AND 36),
  status TEXT NOT NULL CHECK (status IN ('PENDING', 'CONFIRMED', 'FAILED')),
  block_number NUMERIC(78, 0),
  confirmations INTEGER NOT NULL DEFAULT 0 CHECK (confirmations >= 0),
  submitted_at TIMESTAMPTZ,
  confirmed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (chain_id, tx_hash)
);

CREATE INDEX onchain_transactions_user_created_idx
  ON onchain_transactions (user_id, created_at DESC);

CREATE INDEX onchain_transactions_pending_idx
  ON onchain_transactions (chain_id, created_at)
  WHERE status = 'PENDING';
