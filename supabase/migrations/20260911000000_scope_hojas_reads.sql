CREATE FUNCTION public.registros_servicio_listar_por_rango(
    p_fecha_desde TIMESTAMPTZ,
    p_fecha_hasta TIMESTAMPTZ,
    p_sucursal_id BIGINT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE v_resultado JSONB;
BEGIN
    PERFORM petstore_private.requerir_usuario_activo();
    IF p_fecha_desde IS NULL OR p_fecha_hasta IS NULL OR p_fecha_hasta <= p_fecha_desde THEN
        RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'RANGO_FECHAS_INVALIDO';
    END IF;
    IF p_sucursal_id IS NOT NULL THEN
        PERFORM petstore_private.requerir_acceso_sucursal(p_sucursal_id);
    END IF;

    WITH base AS (
        SELECT rs.*
        FROM public.registros_servicio rs
        INNER JOIN public.citas c ON c.id = rs.cita_id
        WHERE rs.activo = TRUE
          AND c.inicio_programado >= p_fecha_desde
          AND c.inicio_programado < p_fecha_hasta
          AND (p_sucursal_id IS NULL OR c.sucursal_id = p_sucursal_id)
          AND petstore_private.tiene_acceso_sucursal(c.sucursal_id)
    )
    SELECT JSONB_BUILD_OBJECT(
        'datos', COALESCE((
            SELECT JSONB_AGG(
                TO_JSONB(p) || JSONB_BUILD_OBJECT(
                    'adicionales', COALESCE((
                        SELECT JSONB_AGG(TO_JSONB(a) ORDER BY a.servicio_id)
                        FROM public.registros_servicio_adicionales a
                        WHERE a.registro_servicio_id = p.id AND a.activo = TRUE
                    ), '[]'::JSONB),
                    'fotos', COALESCE((
                        SELECT JSONB_AGG(TO_JSONB(f) ORDER BY f.momento, f.id)
                        FROM public.registros_servicio_fotos f
                        WHERE f.registro_servicio_id = p.id
                    ), '[]'::JSONB)
                ) ORDER BY p.id
            )
            FROM base p
        ), '[]'::JSONB),
        'total', (SELECT COUNT(*) FROM base),
        'limite', NULL,
        'offset', 0
    ) INTO v_resultado;
    RETURN v_resultado;
END;
$$;

REVOKE ALL ON FUNCTION public.registros_servicio_listar_por_rango(TIMESTAMPTZ, TIMESTAMPTZ, BIGINT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.registros_servicio_listar_por_rango(TIMESTAMPTZ, TIMESTAMPTZ, BIGINT) TO authenticated, service_role;
