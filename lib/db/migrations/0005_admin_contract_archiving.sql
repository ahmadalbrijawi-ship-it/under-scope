ALTER TABLE under_scope_contract_requests
  ADD COLUMN IF NOT EXISTS archived_at timestamptz;
