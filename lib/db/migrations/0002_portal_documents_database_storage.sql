ALTER TABLE under_scope_documents
  ADD COLUMN IF NOT EXISTS storage_backend text NOT NULL DEFAULT 'google_cloud_storage',
  ADD COLUMN IF NOT EXISTS file_data bytea;
