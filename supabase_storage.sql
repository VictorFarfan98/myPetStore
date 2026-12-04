-- Idempotent Supabase Storage setup.
-- This file does not delete or modify stored objects.

BEGIN;

INSERT INTO storage.buckets (
    id,
    name,
    public,
    file_size_limit,
    allowed_mime_types
)
VALUES (
    'petstore',
    'petstore',
    FALSE,
    10485760,
    ARRAY['image/jpeg', 'image/png', 'image/webp']::text[]
)
ON CONFLICT (id) DO UPDATE
SET
    name = EXCLUDED.name,
    public = FALSE,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Authenticated users can upload service photos" ON storage.objects;
CREATE POLICY "Authenticated users can upload service photos"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
    bucket_id = 'petstore'
    AND name ~ '^services/[0-9]+/(ingreso|egreso)/[0-9a-fA-F-]+\.(jpg|jpeg|png|webp)$'
    AND petstore_private.puede_acceder_cita(
        NULLIF(SUBSTRING(name FROM '^services/([0-9]+)/'), '')::BIGINT
    )
);

DROP POLICY IF EXISTS "Authenticated users can read service photos" ON storage.objects;
CREATE POLICY "Authenticated users can read service photos"
ON storage.objects
FOR SELECT
TO authenticated
USING (
    bucket_id = 'petstore'
    AND name ~ '^services/[0-9]+/(ingreso|egreso)/[0-9a-fA-F-]+\.(jpg|jpeg|png|webp)$'
    AND petstore_private.puede_acceder_cita(
        NULLIF(SUBSTRING(name FROM '^services/([0-9]+)/'), '')::BIGINT
    )
);

COMMIT;
