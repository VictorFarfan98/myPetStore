DROP FUNCTION IF EXISTS public.paquetes_listar();

CREATE FUNCTION public.paquetes_listar(
    p_limite BIGINT DEFAULT 20,
    p_offset BIGINT DEFAULT 0
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE v_resultado JSONB;
BEGIN
    PERFORM petstore_private.requerir_admin_propietario();
    PERFORM petstore_private.validar_paginacion(p_limite, p_offset);

    WITH base AS (
        SELECT * FROM public.paquetes
    ), pagina AS (
        SELECT * FROM base ORDER BY activo DESC, creado_en DESC, id DESC LIMIT p_limite OFFSET p_offset
    )
    SELECT JSONB_BUILD_OBJECT(
        'datos', COALESCE((
            SELECT JSONB_AGG(JSONB_BUILD_OBJECT(
                'id', p.id,
                'nombre', p.nombre,
                'precio', p.precio,
                'vigencia_dias', p.vigencia_dias,
                'activo', p.activo,
                'creado_por_usuario_id', p.creado_por_usuario_id,
                'creado_en', p.creado_en,
                'servicios', COALESCE((
                    SELECT JSONB_AGG(JSONB_BUILD_OBJECT(
                        'servicio_id', ps.servicio_id,
                        'servicio_nombre', s.nombre,
                        'cantidad', ps.cantidad
                    ) ORDER BY s.nombre)
                    FROM public.paquetes_servicios ps
                    INNER JOIN public.servicios s ON s.id = ps.servicio_id
                    WHERE ps.paquete_id = p.id
                ), '[]'::JSONB),
                'asignaciones', COALESCE((
                    SELECT JSONB_AGG(JSONB_BUILD_OBJECT(
                        'id', asignacion.id,
                        'cliente_id', asignacion.cliente_id,
                        'cliente_nombre', asignacion.cliente_nombre,
                        'precio_pagado', asignacion.precio_pagado,
                        'fecha_expiracion', asignacion.fecha_expiracion,
                        'servicios_incluidos', asignacion.servicios_incluidos,
                        'asignado_por_usuario_id', asignacion.asignado_por_usuario_id,
                        'asignado_en', asignacion.asignado_en
                    ) ORDER BY asignacion.asignado_en DESC, asignacion.id DESC)
                    FROM LATERAL (
                        SELECT pa.id, pa.cliente_id, c.nombre AS cliente_nombre,
                               pa.precio_pagado, pa.fecha_expiracion,
                               pa.servicios_incluidos, pa.asignado_por_usuario_id,
                               pa.asignado_en
                        FROM public.paquetes_asignaciones pa
                        INNER JOIN public.clientes c ON c.id = pa.cliente_id
                        WHERE pa.paquete_id = p.id
                        ORDER BY pa.asignado_en DESC, pa.id DESC
                        LIMIT 5
                    ) asignacion
                ), '[]'::JSONB),
                'asignaciones_total', (
                    SELECT COUNT(*)
                    FROM public.paquetes_asignaciones pa
                    WHERE pa.paquete_id = p.id
                )
            ) ORDER BY p.activo DESC, p.creado_en DESC, p.id DESC)
            FROM pagina p
        ), '[]'::JSONB),
        'total', (SELECT COUNT(*) FROM base),
        'limite', p_limite,
        'offset', p_offset
    ) INTO v_resultado;

    RETURN v_resultado;
END;
$$;

REVOKE ALL ON FUNCTION public.paquetes_listar(BIGINT, BIGINT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.paquetes_listar(BIGINT, BIGINT) TO authenticated, service_role;
