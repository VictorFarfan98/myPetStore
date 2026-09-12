-- Restrict service photos to accessible appointments and approved image files.

BEGIN;

UPDATE storage.buckets
SET
    file_size_limit = 10485760,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp']::text[]
WHERE id = 'petstore';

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
