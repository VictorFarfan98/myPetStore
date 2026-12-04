CREATE OR REPLACE FUNCTION petstore_private.es_encargado_o_superior()
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
    SELECT petstore_private.usuario_activo();
$$;

CREATE OR REPLACE FUNCTION petstore_private.requerir_reportes()
RETURNS UUID
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE v_usuario_id UUID;
BEGIN
    v_usuario_id := petstore_private.requerir_usuario_activo();
    IF NOT petstore_private.es_service_role() AND NOT EXISTS (
        SELECT 1 FROM public.usuarios u
        WHERE u.id = v_usuario_id AND u.rol IN ('administrador', 'propietario', 'encargado')
    ) THEN
        RAISE EXCEPTION USING ERRCODE = 'PA001', MESSAGE = 'REPORTES_NO_AUTORIZADOS';
    END IF;
    RETURN v_usuario_id;
END;
$$;

DROP TRIGGER trg_validar_usuario_trabajador ON public.usuarios;
DROP TRIGGER trg_validar_sucursal_trabajador ON public.usuarios_sucursales;
DROP FUNCTION petstore_private.validar_asignacion_trabajador();

CREATE OR REPLACE FUNCTION petstore_private.puede_acceder_cita(p_cita_id BIGINT)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.citas c
        WHERE c.id = p_cita_id AND petstore_private.tiene_acceso_sucursal(c.sucursal_id)
    );
$$;

CREATE OR REPLACE FUNCTION petstore_private.requerir_acceso_sucursal(p_sucursal_id BIGINT)
RETURNS UUID
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE v_usuario_id UUID;
BEGIN
    v_usuario_id := petstore_private.requerir_usuario_activo();
    IF NOT petstore_private.tiene_acceso_sucursal(p_sucursal_id) THEN
        RAISE EXCEPTION USING ERRCODE = 'PA001', MESSAGE = 'SUCURSAL_NO_AUTORIZADA';
    END IF;
    RETURN v_usuario_id;
END;
$$;

ALTER POLICY sucursales_select ON public.sucursales
USING (
    (SELECT petstore_private.es_admin_propietario())
    OR (activo = TRUE AND (SELECT petstore_private.tiene_acceso_sucursal(id)))
);

DROP TRIGGER trg_proteger_hoja_de_trabajador ON public.registros_servicio;
DROP FUNCTION petstore_private.proteger_hoja_de_trabajador();

CREATE OR REPLACE FUNCTION petstore_private.puede_editar_pagos(p_registro_servicio_id BIGINT)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.registros_servicio rs
        INNER JOIN public.citas c ON c.id = rs.cita_id
        WHERE rs.id = p_registro_servicio_id
          AND petstore_private.tiene_acceso_sucursal(c.sucursal_id)
          AND (petstore_private.es_admin_propietario() OR (rs.activo AND rs.estado = 'en_progreso'))
    );
$$;

-- Allow the transactional payment flow to complete a record without granting direct writes to completed records.
ALTER FUNCTION public.pagos_reemplazar_lista(BIGINT, JSONB, TEXT) SET SCHEMA petstore_private;
REVOKE ALL ON FUNCTION petstore_private.pagos_reemplazar_lista(BIGINT, JSONB, TEXT) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.pagos_reemplazar_lista(
    p_registro_servicio_id BIGINT,
    p_pagos JSONB,
    p_motivo TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    v_registro public.registros_servicio;
    v_es_admin BOOLEAN;
BEGIN
    PERFORM petstore_private.requerir_usuario_activo();
    v_es_admin := petstore_private.es_admin_propietario();
    SELECT rs.* INTO v_registro
    FROM public.registros_servicio rs
    WHERE rs.id = p_registro_servicio_id
      AND (rs.activo OR v_es_admin)
      AND petstore_private.puede_acceder_registro(rs.id)
    FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION USING ERRCODE = 'PN001', MESSAGE = 'REGISTRO_NO_ENCONTRADO';
    END IF;
    IF v_registro.estado = 'completado' AND NOT v_es_admin THEN
        RAISE EXCEPTION USING ERRCODE = 'PA001', MESSAGE = 'SOLO_ADMIN_PUEDE_EDITAR_COMPLETADO';
    END IF;
    RETURN petstore_private.pagos_reemplazar_lista(p_registro_servicio_id, p_pagos, p_motivo);
END;
$$;

REVOKE ALL ON FUNCTION public.pagos_reemplazar_lista(BIGINT, JSONB, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pagos_reemplazar_lista(BIGINT, JSONB, TEXT) TO authenticated, service_role;

CREATE FUNCTION public.citas_obtener_totales_panel()
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = ''
AS $$
DECLARE v_resultado JSONB;
BEGIN
    PERFORM petstore_private.requerir_usuario_activo();
    SELECT JSONB_BUILD_OBJECT(
        'completadas', COUNT(*) FILTER (
            WHERE c.estado = 'atendida' OR EXISTS (
                SELECT 1 FROM public.registros_servicio rs
                WHERE rs.cita_id = c.id AND rs.activo AND rs.estado = 'completado'
            )
        ),
        'proximas', COUNT(*) FILTER (
            WHERE c.inicio_programado >= CURRENT_TIMESTAMP
              AND c.estado NOT IN ('atendida', 'cancelada', 'no_asistio')
        )
    ) INTO v_resultado
    FROM public.citas c
    INNER JOIN public.sucursales s ON s.id = c.sucursal_id
    WHERE c.activo AND s.activo;
    RETURN v_resultado;
END;
$$;

REVOKE ALL ON FUNCTION public.citas_obtener_totales_panel() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.citas_obtener_totales_panel() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.registros_servicio_listar_por_rango(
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
          AND petstore_private.puede_acceder_cita(c.id)
    )
    SELECT JSONB_BUILD_OBJECT(
        'datos', COALESCE((
            SELECT JSONB_AGG(
                TO_JSONB(p) || JSONB_BUILD_OBJECT(
                    'adicionales', COALESCE((
                        SELECT JSONB_AGG(TO_JSONB(a) ORDER BY a.servicio_id)
                        FROM public.registros_servicio_adicionales a
                        WHERE a.registro_servicio_id = p.id AND a.activo = TRUE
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
