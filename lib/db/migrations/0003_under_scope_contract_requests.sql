CREATE TABLE IF NOT EXISTS under_scope_contract_requests (
  id serial PRIMARY KEY,
  entity_id integer NOT NULL REFERENCES under_scope_entities(id) ON DELETE CASCADE,
  created_by integer REFERENCES under_scope_users(id) ON DELETE SET NULL,
  representative_name text NOT NULL,
  representative_title text NOT NULL DEFAULT '',
  requested_service text NOT NULL,
  customer_notes text NOT NULL DEFAULT '',
  contract_text text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending_review',
  company_note text NOT NULL DEFAULT '',
  client_signature_name text NOT NULL DEFAULT '',
  client_signed_at timestamptz,
  approved_by_name text NOT NULL DEFAULT '',
  approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS under_scope_contract_requests_entity_idx
  ON under_scope_contract_requests (entity_id);
CREATE INDEX IF NOT EXISTS under_scope_contract_requests_status_idx
  ON under_scope_contract_requests (status);
