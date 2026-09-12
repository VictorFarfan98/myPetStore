CREATE OR REPLACE FUNCTION public.validar_consistencia_cita_registro_id(p_cita_id BIGINT)
RETURNS VOID
LANGUAGE plpgsql
AS $$
DECLARE
    v_estado public.estado_cita;
    v_cantidad_registros INTEGER;
BEGIN
    IF p_cita_id IS NULL THEN
        RETURN;
    END IF;

    SELECT c.estado
    INTO v_estado
    FROM public.citas c
    WHERE c.id = p_cita_id;

    IF NOT FOUND THEN
        RETURN;
    END IF;

    SELECT COUNT(*)::INTEGER
    INTO v_cantidad_registros
    FROM public.registros_servicio rs
    WHERE rs.cita_id = p_cita_id;

    IF v_estado = 'atendida' AND v_cantidad_registros <> 1 THEN
        RAISE EXCEPTION
            'La cita % está atendida y debe tener exactamente un registro de servicio',
            p_cita_id;
    END IF;

    IF v_estado NOT IN ('atendida', 'cancelada', 'no_asistio') AND v_cantidad_registros <> 0 THEN
        RAISE EXCEPTION
            'La cita % no está atendida y no puede tener un registro de servicio',
            p_cita_id;
    END IF;
END;
$$;
