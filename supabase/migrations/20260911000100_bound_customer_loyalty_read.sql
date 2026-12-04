DROP FUNCTION public.clientes_progreso_fidelidad_listar();

CREATE FUNCTION public.clientes_progreso_fidelidad_listar(
    p_cliente_ids BIGINT[] DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE v_resultado JSONB;
BEGIN
    PERFORM petstore_private.requerir_usuario_activo();

    SELECT COALESCE(JSONB_AGG(JSONB_BUILD_OBJECT(
        'cliente_id', c.id,
        'servicio_id', s.id,
        'servicio_nombre', s.nombre,
        'completados', CASE
            WHEN fc.primer_progreso_en IS NULL
              OR CURRENT_TIMESTAMP > fc.primer_progreso_en + (config.fidelidad_dias_para_completar * INTERVAL '1 day')
              OR (
                  config.fidelidad_dias_inactividad IS NOT NULL
                  AND CURRENT_TIMESTAMP > fc.ultimo_progreso_en + (config.fidelidad_dias_inactividad * INTERVAL '1 day')
              )
            THEN 0
            ELSE COALESCE(fc.completados, 0)
        END,
        'requeridos', config.servicios_requeridos_cupon,
        'primer_progreso_en', fc.primer_progreso_en,
        'ultimo_progreso_en', fc.ultimo_progreso_en
    ) ORDER BY c.id, s.nombre), '[]'::JSONB)
    INTO v_resultado
    FROM public.clientes c
    CROSS JOIN public.configuracion_sistema config
    INNER JOIN public.servicios s ON s.activo = TRUE AND s.es_adicional = FALSE
    LEFT JOIN public.fidelidad_clientes_servicios fc
        ON fc.cliente_id = c.id AND fc.servicio_id = s.id
    WHERE c.activo = TRUE
      AND config.id = 1
      AND (p_cliente_ids IS NULL OR c.id = ANY(p_cliente_ids));

    RETURN v_resultado;
END;
$$;

REVOKE ALL ON FUNCTION public.clientes_progreso_fidelidad_listar(BIGINT[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.clientes_progreso_fidelidad_listar(BIGINT[]) TO authenticated, service_role;
