ALTER TABLE under_scope_contract_requests
  ADD COLUMN IF NOT EXISTS package_value numeric(12, 2),
  ADD COLUMN IF NOT EXISTS contract_start_date date,
  ADD COLUMN IF NOT EXISTS contract_end_date date;
