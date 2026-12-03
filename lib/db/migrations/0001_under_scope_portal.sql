CREATE TABLE IF NOT EXISTS under_scope_entities (
  id serial PRIMARY KEY,
  name text NOT NULL,
  entity_type text NOT NULL,
  package_tier text NOT NULL,
  zone text NOT NULL DEFAULT '',
  commercial_reg_no text NOT NULL DEFAULT '',
  municipality_license_no text NOT NULL DEFAULT '',
  civil_defense_cert_no text NOT NULL DEFAULT '',
  lease_expiry_date date,
  national_address text NOT NULL DEFAULT '',
  contact_name text NOT NULL DEFAULT '',
  contact_email text NOT NULL DEFAULT '',
  contact_phone text NOT NULL DEFAULT '',
  contract_status text NOT NULL DEFAULT 'prospect',
  contract_value numeric(12, 2) NOT NULL,
  contract_start_date date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS under_scope_users (
  id serial PRIMARY KEY,
  full_name text NOT NULL,
  email text NOT NULL,
  password_hash text NOT NULL,
  role text NOT NULL,
  entity_id integer REFERENCES under_scope_entities(id) ON DELETE CASCADE,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT under_scope_users_email_unique UNIQUE (email)
);

CREATE TABLE IF NOT EXISTS under_scope_licenses (
  id serial PRIMARY KEY,
  entity_id integer NOT NULL REFERENCES under_scope_entities(id) ON DELETE CASCADE,
  title text NOT NULL,
  license_type text NOT NULL,
  issue_date date,
  expiry_date date NOT NULL,
  alert_45_sent boolean NOT NULL DEFAULT false,
  alert_15_sent boolean NOT NULL DEFAULT false,
  pro_status text NOT NULL DEFAULT 'pending',
  government_fees_note text NOT NULL DEFAULT 'الرسوم الحكومية على العميل',
  assigned_pro_id integer REFERENCES under_scope_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS under_scope_compliance_audits (
  id serial PRIMARY KEY,
  entity_id integer NOT NULL REFERENCES under_scope_entities(id) ON DELETE CASCADE,
  audit_type text NOT NULL,
  audit_date date NOT NULL,
  inspector_id integer REFERENCES under_scope_users(id) ON DELETE SET NULL,
  summary text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS under_scope_audit_findings (
  id serial PRIMARY KEY,
  audit_id integer NOT NULL REFERENCES under_scope_compliance_audits(id) ON DELETE CASCADE,
  entity_id integer NOT NULL REFERENCES under_scope_entities(id) ON DELETE CASCADE,
  severity text NOT NULL,
  description text NOT NULL,
  photo_urls jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'open',
  closure_note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS under_scope_attendance_logs (
  id serial PRIMARY KEY,
  entity_id integer NOT NULL REFERENCES under_scope_entities(id) ON DELETE CASCADE,
  employee_name text NOT NULL,
  log_date date NOT NULL,
  check_in text,
  check_out text,
  location_method text NOT NULL DEFAULT 'manual',
  location_verified boolean NOT NULL DEFAULT false,
  site_name text NOT NULL DEFAULT '',
  latitude numeric(10, 7),
  longitude numeric(10, 7),
  late_minutes integer NOT NULL DEFAULT 0,
  absence boolean NOT NULL DEFAULT false,
  early_departure_minutes integer NOT NULL DEFAULT 0,
  overtime_minutes integer NOT NULL DEFAULT 0,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS under_scope_financial_entries (
  id serial PRIMARY KEY,
  entity_id integer NOT NULL REFERENCES under_scope_entities(id) ON DELETE CASCADE,
  entry_type text NOT NULL,
  category text NOT NULL,
  description text NOT NULL,
  amount numeric(12, 2) NOT NULL,
  entry_date date NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  invoice_number text NOT NULL DEFAULT '',
  created_by integer REFERENCES under_scope_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS under_scope_documents (
  id serial PRIMARY KEY,
  entity_id integer NOT NULL REFERENCES under_scope_entities(id) ON DELETE CASCADE,
  document_type text NOT NULL,
  original_file_name text NOT NULL,
  content_type text NOT NULL,
  object_key text NOT NULL,
  uploaded_by integer REFERENCES under_scope_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT under_scope_documents_object_key_unique UNIQUE (object_key)
);

CREATE TABLE IF NOT EXISTS under_scope_support_requests (
  id serial PRIMARY KEY,
  entity_id integer NOT NULL REFERENCES under_scope_entities(id) ON DELETE CASCADE,
  created_by integer REFERENCES under_scope_users(id) ON DELETE SET NULL,
  category text NOT NULL,
  subject text NOT NULL,
  description text NOT NULL,
  status text NOT NULL DEFAULT 'new',
  response text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS under_scope_monthly_reports (
  id serial PRIMARY KEY,
  entity_id integer REFERENCES under_scope_entities(id) ON DELETE CASCADE,
  report_month text NOT NULL,
  snapshot jsonb NOT NULL,
  generated_by integer REFERENCES under_scope_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS under_scope_audit_log (
  id serial PRIMARY KEY,
  actor_user_id integer REFERENCES under_scope_users(id) ON DELETE SET NULL,
  actor_name text NOT NULL,
  actor_role text NOT NULL,
  entity_id integer REFERENCES under_scope_entities(id) ON DELETE SET NULL,
  action text NOT NULL,
  resource text NOT NULL,
  resource_id integer,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS under_scope_notifications (
  id serial PRIMARY KEY,
  user_id integer NOT NULL REFERENCES under_scope_users(id) ON DELETE CASCADE,
  entity_id integer NOT NULL REFERENCES under_scope_entities(id) ON DELETE CASCADE,
  license_id integer NOT NULL REFERENCES under_scope_licenses(id) ON DELETE CASCADE,
  notification_type text NOT NULL,
  message text NOT NULL,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS under_scope_entities_status_idx ON under_scope_entities(contract_status);
CREATE INDEX IF NOT EXISTS under_scope_entities_zone_idx ON under_scope_entities(zone);
CREATE INDEX IF NOT EXISTS under_scope_users_role_idx ON under_scope_users(role);
CREATE INDEX IF NOT EXISTS under_scope_users_entity_idx ON under_scope_users(entity_id);
CREATE INDEX IF NOT EXISTS under_scope_licenses_entity_idx ON under_scope_licenses(entity_id);
CREATE INDEX IF NOT EXISTS under_scope_licenses_expiry_idx ON under_scope_licenses(expiry_date);
CREATE INDEX IF NOT EXISTS under_scope_licenses_pro_idx ON under_scope_licenses(assigned_pro_id);
CREATE INDEX IF NOT EXISTS under_scope_audits_entity_idx ON under_scope_compliance_audits(entity_id);
CREATE INDEX IF NOT EXISTS under_scope_audits_date_idx ON under_scope_compliance_audits(audit_date);
CREATE INDEX IF NOT EXISTS under_scope_findings_entity_idx ON under_scope_audit_findings(entity_id);
CREATE INDEX IF NOT EXISTS under_scope_findings_status_idx ON under_scope_audit_findings(status);
CREATE INDEX IF NOT EXISTS under_scope_attendance_entity_date_idx ON under_scope_attendance_logs(entity_id, log_date);
CREATE INDEX IF NOT EXISTS under_scope_attendance_date_idx ON under_scope_attendance_logs(log_date);
CREATE INDEX IF NOT EXISTS under_scope_finance_entity_date_idx ON under_scope_financial_entries(entity_id, entry_date);
CREATE INDEX IF NOT EXISTS under_scope_finance_status_idx ON under_scope_financial_entries(status);
CREATE INDEX IF NOT EXISTS under_scope_documents_entity_idx ON under_scope_documents(entity_id);
CREATE INDEX IF NOT EXISTS under_scope_support_entity_idx ON under_scope_support_requests(entity_id);
CREATE INDEX IF NOT EXISTS under_scope_support_status_idx ON under_scope_support_requests(status);
CREATE UNIQUE INDEX IF NOT EXISTS under_scope_monthly_reports_entity_month_idx ON under_scope_monthly_reports(entity_id, report_month);
CREATE INDEX IF NOT EXISTS under_scope_audit_log_created_idx ON under_scope_audit_log(created_at);
CREATE INDEX IF NOT EXISTS under_scope_audit_log_entity_idx ON under_scope_audit_log(entity_id);
CREATE UNIQUE INDEX IF NOT EXISTS under_scope_notifications_license_type_user_idx ON under_scope_notifications(license_id, notification_type, user_id);
CREATE INDEX IF NOT EXISTS under_scope_notifications_user_idx ON under_scope_notifications(user_id, created_at);
