CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;

CREATE INDEX IF NOT EXISTS ix_clientes_nombre_trgm_activo
    ON public.clientes USING GIN (nombre extensions.gin_trgm_ops)
    WHERE activo = TRUE;

CREATE INDEX IF NOT EXISTS ix_clientes_telefono_trgm_activo
    ON public.clientes USING GIN (telefono extensions.gin_trgm_ops)
    WHERE activo = TRUE;

CREATE INDEX IF NOT EXISTS ix_clientes_email_trgm_activo
    ON public.clientes USING GIN ((COALESCE(email, '')) extensions.gin_trgm_ops)
    WHERE activo = TRUE;

CREATE INDEX IF NOT EXISTS ix_clientes_notas_trgm_activo
    ON public.clientes USING GIN ((COALESCE(notas, '')) extensions.gin_trgm_ops)
    WHERE activo = TRUE;

CREATE INDEX IF NOT EXISTS ix_mascotas_nombre_trgm_activo
    ON public.mascotas USING GIN (nombre extensions.gin_trgm_ops)
    WHERE activo = TRUE;

CREATE INDEX IF NOT EXISTS ix_mascotas_raza_trgm_activo
    ON public.mascotas USING GIN ((COALESCE(raza, '')) extensions.gin_trgm_ops)
    WHERE activo = TRUE;
