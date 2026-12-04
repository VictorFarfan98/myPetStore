CREATE FUNCTION public.cupones_listar_por_cliente_admin(
    p_cliente_id BIGINT,
    p_limite BIGINT DEFAULT 20,
    p_offset BIGINT DEFAULT 0
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE v_resultado JSONB;
BEGIN
    PERFORM petstore_private.requerir_admin_propietario();
    PERFORM petstore_private.validar_paginacion(p_limite, p_offset);

    WITH base AS (
        SELECT *
        FROM public.cupones
        WHERE cliente_id = p_cliente_id OR cliente_id IS NULL
    ), pagina AS (
        SELECT * FROM base ORDER BY creado_en DESC, id ASC LIMIT p_limite OFFSET p_offset
    )
    SELECT JSONB_BUILD_OBJECT(
        'datos', COALESCE((SELECT JSONB_AGG(TO_JSONB(p) ORDER BY p.creado_en DESC, p.id) FROM pagina p), '[]'::JSONB),
        'total', (SELECT COUNT(*) FROM base), 'limite', p_limite, 'offset', p_offset
    ) INTO v_resultado;

    RETURN v_resultado;
END;
$$;

REVOKE ALL ON FUNCTION public.cupones_listar_por_cliente_admin(BIGINT, BIGINT, BIGINT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cupones_listar_por_cliente_admin(BIGINT, BIGINT, BIGINT) TO authenticated, service_role;
