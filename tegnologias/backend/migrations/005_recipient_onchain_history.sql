ALTER TABLE onchain_transactions
  DROP CONSTRAINT onchain_transactions_chain_id_tx_hash_key;

ALTER TABLE onchain_transactions
  ADD CONSTRAINT onchain_transactions_user_chain_hash_key
  UNIQUE (user_id, chain_id, tx_hash);
