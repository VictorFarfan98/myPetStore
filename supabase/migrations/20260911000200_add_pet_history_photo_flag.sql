CREATE OR REPLACE FUNCTION public.mascotas_obtener_historial(p_mascota_id BIGINT)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    v_mascota public.mascotas;
    v_cliente public.clientes;
    v_resultado JSONB;
BEGIN
    PERFORM petstore_private.requerir_usuario_activo();

    SELECT m.* INTO v_mascota
    FROM public.mascotas m
    INNER JOIN public.clientes c ON c.id = m.cliente_id
    WHERE m.id = p_mascota_id
      AND m.activo = TRUE
      AND c.activo = TRUE;
    IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE = 'PN001', MESSAGE = 'MASCOTA_NO_ENCONTRADA'; END IF;

    SELECT c.* INTO v_cliente
    FROM public.clientes c
    WHERE c.id = v_mascota.cliente_id;

    SELECT JSONB_BUILD_OBJECT(
        'mascota', TO_JSONB(v_mascota),
        'cliente', TO_JSONB(v_cliente),
        'citas', COALESCE((
            SELECT JSONB_AGG(
                TO_JSONB(c) || JSONB_BUILD_OBJECT(
                    'sucursal', TO_JSONB(su),
                    'servicio', TO_JSONB(se),
                    'peluquero', CASE WHEN pe.id IS NULL THEN NULL ELSE TO_JSONB(pe) END,
                    'registro_servicio', CASE WHEN rs.id IS NULL THEN NULL ELSE
                        TO_JSONB(rs) || JSONB_BUILD_OBJECT(
                            'has_photos', EXISTS (
                                SELECT 1
                                FROM public.registros_servicio_fotos f
                                WHERE f.registro_servicio_id = rs.id
                            ),
                            'pagos', COALESCE((
                                SELECT JSONB_AGG(TO_JSONB(pa) ORDER BY pa.creado_en, pa.id)
                                FROM public.pagos pa
                                WHERE pa.registro_servicio_id = rs.id AND pa.activo = TRUE
                            ), '[]'::JSONB),
                            'cupon', CASE WHEN cu.id IS NULL THEN NULL ELSE TO_JSONB(cu) END
                        ) END
                ) ORDER BY c.inicio_programado DESC, c.id DESC
            )
            FROM public.citas c
            INNER JOIN public.sucursales su ON su.id = c.sucursal_id
            INNER JOIN public.servicios se ON se.id = c.servicio_id
            LEFT JOIN public.peluqueros pe ON pe.id = c.peluquero_id
            LEFT JOIN public.registros_servicio rs ON rs.cita_id = c.id AND rs.activo = TRUE
            LEFT JOIN public.cupones cu ON cu.id = rs.cupon_id
            WHERE c.mascota_id = p_mascota_id AND c.activo = TRUE
        ), '[]'::JSONB)
    ) INTO v_resultado;

    RETURN v_resultado;
END;
$$;
