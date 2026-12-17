CREATE TABLE public.aplicaciones_antipulgas (
    id UUID PRIMARY KEY,
    mascota_id BIGINT NOT NULL REFERENCES public.mascotas(id) ON DELETE RESTRICT,
    registro_servicio_id BIGINT REFERENCES public.registros_servicio(id) ON DELETE SET NULL,
    sucursal_id BIGINT NOT NULL REFERENCES public.sucursales(id) ON DELETE RESTRICT,
    registrada_por_usuario_id UUID NOT NULL REFERENCES public.usuarios(id) ON DELETE RESTRICT,
    tipo TEXT NOT NULL CHECK (tipo IN ('collar', 'pastilla', 'pipeta')),
    producto TEXT NOT NULL CHECK (producto ~ '[^[:space:]]' AND CHAR_LENGTH(producto) <= 160),
    aplicada_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    proxima_aplicacion DATE NOT NULL CHECK (
        ISFINITE(proxima_aplicacion)
        AND proxima_aplicacion > (aplicada_en AT TIME ZONE 'America/Guatemala')::DATE
    ),
    precio NUMERIC(10, 2) NOT NULL CHECK (precio BETWEEN 0 AND 99999999.99)
);

ALTER TABLE public.aplicaciones_antipulgas ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.aplicaciones_antipulgas FROM PUBLIC, anon, authenticated;

CREATE INDEX ix_aplicaciones_antipulgas_hoja ON public.aplicaciones_antipulgas (registro_servicio_id);
CREATE INDEX ix_aplicaciones_antipulgas_mascota
    ON public.aplicaciones_antipulgas (mascota_id, aplicada_en DESC, id DESC);

ALTER TABLE public.registros_servicio
    ADD COLUMN monto_antipulgas NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (monto_antipulgas >= 0);

CREATE OR REPLACE FUNCTION public.sincronizar_montos_registro_servicio()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    v_precio NUMERIC(10, 2);
BEGIN
    IF TG_OP = 'INSERT' THEN
        NEW.monto_antipulgas := 0;
    ELSE
        IF NEW.monto_antipulgas IS DISTINCT FROM OLD.monto_antipulgas THEN
            SELECT COALESCE(SUM(a.precio), 0) INTO NEW.monto_antipulgas
            FROM public.aplicaciones_antipulgas a
            WHERE a.registro_servicio_id = OLD.id;
        END IF;

        IF NEW.servicio_id IS NOT DISTINCT FROM OLD.servicio_id
           AND NEW.tamano_id IS NOT DISTINCT FROM OLD.tamano_id
           AND NEW.usar_promocion IS NOT DISTINCT FROM OLD.usar_promocion
           AND NEW.descuento_cupon IS NOT DISTINCT FROM OLD.descuento_cupon
           AND NEW.precio_base IS NOT DISTINCT FROM OLD.precio_base
           AND NEW.monto_final IS NOT DISTINCT FROM OLD.monto_final THEN
            NEW.monto_final := OLD.monto_final + (NEW.monto_antipulgas - OLD.monto_antipulgas);
            RETURN NEW;
        END IF;
    END IF;

    SELECT CASE WHEN NEW.usar_promocion THEN COALESCE(ps.precio_promocional, ps.precio) ELSE ps.precio END INTO v_precio
    FROM public.precios_servicios ps
    INNER JOIN public.citas c ON c.id = NEW.cita_id
    INNER JOIN public.mascotas m ON m.id = c.mascota_id
    WHERE ps.servicio_id = NEW.servicio_id
      AND ps.especie = m.especie
      AND ps.tamano_id = NEW.tamano_id
      AND ps.activo = TRUE;
    IF NOT FOUND THEN
        RAISE EXCEPTION USING ERRCODE = 'PN001', MESSAGE = 'CONFIGURACION_PRECIO_SERVICIO_NO_ENCONTRADA';
    END IF;

    NEW.precio_base := v_precio;
    NEW.monto_final := v_precio
        + COALESCE((SELECT SUM(a.precio * a.cantidad)
                    FROM public.registros_servicio_adicionales a
                    WHERE a.registro_servicio_id = NEW.id AND a.activo = TRUE), 0)
        - NEW.descuento_cupon + NEW.monto_antipulgas;
    RETURN NEW;
END;
$$;

CREATE FUNCTION public.antipulgas_registrar(
    p_id UUID,
    p_registro_servicio_id BIGINT,
    p_mascota_id BIGINT,
    p_tipo TEXT,
    p_producto TEXT,
    p_proxima_aplicacion DATE,
    p_precio NUMERIC
)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    v_actor UUID;
    v_hoja public.registros_servicio;
    v_cita public.citas;
    v_aplicacion public.aplicaciones_antipulgas;
    v_producto TEXT := REGEXP_REPLACE(p_producto, '^[[:space:]]+|[[:space:]]+$', '', 'g');
BEGIN
    v_actor := petstore_private.requerir_usuario_activo();
    IF v_actor IS NULL THEN
        RAISE EXCEPTION USING ERRCODE = 'PA001', MESSAGE = 'USUARIO_REQUERIDO';
    END IF;

    SELECT * INTO v_hoja FROM public.registros_servicio WHERE id = p_registro_servicio_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION USING ERRCODE = 'PN001', MESSAGE = 'REGISTRO_NO_ENCONTRADO';
    END IF;
    SELECT * INTO STRICT v_cita FROM public.citas WHERE id = v_hoja.cita_id FOR UPDATE;
    PERFORM petstore_private.requerir_acceso_sucursal(v_cita.sucursal_id);

    SELECT * INTO v_aplicacion FROM public.aplicaciones_antipulgas WHERE id = p_id;
    IF FOUND THEN
        IF ROW(v_aplicacion.registro_servicio_id, v_aplicacion.mascota_id, v_aplicacion.registrada_por_usuario_id,
               v_aplicacion.tipo, v_aplicacion.producto, v_aplicacion.proxima_aplicacion, v_aplicacion.precio)
           IS NOT DISTINCT FROM ROW(p_registro_servicio_id, p_mascota_id, v_actor,
                                    p_tipo, v_producto, p_proxima_aplicacion, p_precio) THEN
            RETURN;
        END IF;
        RAISE EXCEPTION USING ERRCODE = 'PC001', MESSAGE = 'ANTIPULGAS_SOLICITUD_DUPLICADA';
    END IF;

    IF v_cita.mascota_id IS DISTINCT FROM p_mascota_id THEN
        RAISE EXCEPTION USING ERRCODE = 'PE001', MESSAGE = 'ANTIPULGAS_MASCOTA_CAMBIO';
    END IF;
    IF NOT v_hoja.activo OR NOT v_cita.activo OR v_cita.estado IN ('cancelada', 'no_asistio') THEN
        RAISE EXCEPTION USING ERRCODE = 'PE001', MESSAGE = 'ANTIPULGAS_HOJA_NO_DISPONIBLE';
    END IF;
    IF v_hoja.estado <> 'en_progreso' OR v_hoja.monto_pagado > 0 OR EXISTS (
        SELECT 1 FROM public.pagos p WHERE p.registro_servicio_id = v_hoja.id AND p.activo
    ) THEN
        RAISE EXCEPTION USING ERRCODE = 'PE001', MESSAGE = 'ANTIPULGAS_PAGOS_REGISTRADOS';
    END IF;
    IF p_proxima_aplicacion IS NULL OR NOT ISFINITE(p_proxima_aplicacion)
       OR p_proxima_aplicacion <= (NOW() AT TIME ZONE 'America/Guatemala')::DATE THEN
        RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'ANTIPULGAS_FECHA_INVALIDA';
    END IF;
    IF p_id IS NULL OR p_tipo IS NULL OR p_tipo NOT IN ('collar', 'pastilla', 'pipeta')
       OR v_producto IS NULL OR v_producto = '' OR CHAR_LENGTH(v_producto) > 160
       OR p_precio IS NULL OR NOT (p_precio BETWEEN 0 AND 99999999.99) OR p_precio <> ROUND(p_precio, 2) THEN
        RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'ANTIPULGAS_DATOS_INVALIDOS';
    END IF;
    IF v_hoja.monto_final IS NULL OR v_hoja.monto_final + p_precio > 99999999.99 THEN
        RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'ANTIPULGAS_TOTAL_INVALIDO';
    END IF;

    PERFORM petstore_private.establecer_actor();
    INSERT INTO public.aplicaciones_antipulgas
        (id, mascota_id, registro_servicio_id, sucursal_id, registrada_por_usuario_id, tipo, producto, proxima_aplicacion, precio)
    VALUES (p_id, v_cita.mascota_id, v_hoja.id, v_cita.sucursal_id, v_actor, p_tipo, v_producto, p_proxima_aplicacion, p_precio)
    RETURNING * INTO v_aplicacion;

    IF p_precio > 0 THEN
        UPDATE public.registros_servicio SET monto_antipulgas = monto_antipulgas + p_precio WHERE id = v_hoja.id;
    END IF;
    PERFORM petstore_private.auditar_cambio(
        'aplicaciones_antipulgas', p_id::TEXT, 'insertar', NULL, TO_JSONB(v_aplicacion), v_cita.sucursal_id, NULL
    );
EXCEPTION
    WHEN unique_violation THEN
        RAISE EXCEPTION USING ERRCODE = 'PC001', MESSAGE = 'ANTIPULGAS_SOLICITUD_DUPLICADA';
END;
$$;

CREATE FUNCTION public.antipulgas_listar_por_hojas(p_registro_ids BIGINT[])
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
    PERFORM petstore_private.requerir_usuario_activo();
    RETURN COALESCE((
        SELECT JSONB_AGG(JSONB_BUILD_OBJECT(
            'id', a.id, 'registro_servicio_id', a.registro_servicio_id, 'tipo', a.tipo, 'producto', a.producto,
            'aplicada_en', a.aplicada_en, 'proxima_aplicacion', a.proxima_aplicacion, 'precio', a.precio
        ) ORDER BY a.aplicada_en DESC, a.id DESC)
        FROM public.aplicaciones_antipulgas a
        JOIN public.registros_servicio rs ON rs.id = a.registro_servicio_id
        JOIN public.citas c ON c.id = rs.cita_id
        WHERE rs.id = ANY(p_registro_ids) AND rs.activo AND c.activo
          AND petstore_private.tiene_acceso_sucursal(c.sucursal_id)
    ), '[]'::JSONB);
END;
$$;

CREATE FUNCTION public.antipulgas_listar_por_mascota(
    p_mascota_id BIGINT,
    p_antes_de TIMESTAMPTZ DEFAULT NULL,
    p_antes_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
    PERFORM petstore_private.requerir_usuario_activo();
    IF (p_antes_de IS NULL) <> (p_antes_id IS NULL) THEN
        RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'ANTIPULGAS_PAGINA_INVALIDA';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM public.mascotas m
        JOIN public.clientes c ON c.id = m.cliente_id
        WHERE m.id = p_mascota_id AND m.activo AND c.activo
    ) THEN
        RAISE EXCEPTION USING ERRCODE = 'PN001', MESSAGE = 'MASCOTA_NO_ENCONTRADA';
    END IF;

    RETURN COALESCE((
        SELECT JSONB_AGG(TO_JSONB(a) ORDER BY a.aplicada_en DESC, a.id DESC)
        FROM (
            SELECT id, tipo, producto, aplicada_en, proxima_aplicacion
            FROM public.aplicaciones_antipulgas
            WHERE mascota_id = p_mascota_id
              AND (p_antes_de IS NULL OR (aplicada_en, id) < (p_antes_de, p_antes_id))
            ORDER BY aplicada_en DESC, id DESC
            LIMIT 11
        ) a
    ), '[]'::JSONB);
END;
$$;

CREATE FUNCTION public.pagos_confirmar_hoja(p_registro_servicio_id BIGINT, p_pagos JSONB, p_motivo TEXT DEFAULT NULL)
RETURNS JSONB
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
    v_resultado JSONB;
BEGIN
    v_resultado := public.pagos_reemplazar_lista(p_registro_servicio_id, p_pagos, p_motivo);
    IF (v_resultado #>> '{registro_servicio,monto_pagado}')::NUMERIC IS DISTINCT FROM
       (v_resultado #>> '{registro_servicio,monto_final}')::NUMERIC THEN
        RAISE EXCEPTION USING ERRCODE = 'PE001', MESSAGE = 'TOTAL_PAGO_CAMBIO';
    END IF;
    RETURN v_resultado;
END;
$$;

REVOKE ALL ON FUNCTION public.antipulgas_registrar(UUID, BIGINT, BIGINT, TEXT, TEXT, DATE, NUMERIC) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.antipulgas_listar_por_hojas(BIGINT[]) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.antipulgas_listar_por_mascota(BIGINT, TIMESTAMPTZ, UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.pagos_confirmar_hoja(BIGINT, JSONB, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.antipulgas_registrar(UUID, BIGINT, BIGINT, TEXT, TEXT, DATE, NUMERIC) TO authenticated;
GRANT EXECUTE ON FUNCTION public.antipulgas_listar_por_hojas(BIGINT[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.antipulgas_listar_por_mascota(BIGINT, TIMESTAMPTZ, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.pagos_confirmar_hoja(BIGINT, JSONB, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.registros_servicio_adicionales_reemplazar(p_registro_servicio_id BIGINT, p_adicionales JSONB)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    v_registro public.registros_servicio;
    v_cita public.citas;
    v_item RECORD;
    v_precio NUMERIC(10, 2);
    v_resultado JSONB;
BEGIN
    PERFORM petstore_private.requerir_usuario_activo();
    PERFORM petstore_private.establecer_actor();
    IF JSONB_TYPEOF(p_adicionales) <> 'array' THEN RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'ADICIONALES_DEBE_SER_ARREGLO'; END IF;
    SELECT * INTO v_registro FROM public.registros_servicio WHERE id = p_registro_servicio_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE = 'PN001', MESSAGE = 'REGISTRO_NO_ENCONTRADO'; END IF;
    SELECT * INTO v_cita FROM public.citas WHERE id = v_registro.cita_id FOR UPDATE;
    PERFORM petstore_private.requerir_acceso_sucursal(v_cita.sucursal_id);
    IF v_registro.estado = 'completado' AND NOT petstore_private.es_admin_propietario() THEN RAISE EXCEPTION USING ERRCODE = 'PA001', MESSAGE = 'SOLO_ADMIN_PUEDE_EDITAR_COMPLETADO'; END IF;
    DELETE FROM public.registros_servicio_adicionales WHERE registro_servicio_id = p_registro_servicio_id;
    FOR v_item IN SELECT * FROM JSONB_TO_RECORDSET(p_adicionales) AS x(servicio_id BIGINT, cantidad INTEGER) LOOP
        IF v_item.servicio_id IS NULL OR COALESCE(v_item.cantidad, 0) < 1 THEN RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'ADICIONAL_INVALIDO'; END IF;
        SELECT s.precio INTO v_precio FROM public.servicios s WHERE s.id = v_item.servicio_id AND s.activo = TRUE AND s.es_adicional = TRUE;
        IF NOT FOUND OR v_precio IS NULL THEN RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'PRECIO_ADICIONAL_NO_ENCONTRADO'; END IF;
        INSERT INTO public.registros_servicio_adicionales(registro_servicio_id, servicio_id, cantidad, precio, duracion_minutos)
        VALUES (p_registro_servicio_id, v_item.servicio_id, v_item.cantidad, v_precio, 0);
    END LOOP;
    SELECT COALESCE(JSONB_AGG(TO_JSONB(a) ORDER BY a.servicio_id), '[]'::JSONB) INTO v_resultado
    FROM public.registros_servicio_adicionales a
    WHERE a.registro_servicio_id = p_registro_servicio_id AND a.activo = TRUE;
    UPDATE public.registros_servicio
    SET monto_final = precio_base + COALESCE((SELECT SUM(a.precio * a.cantidad) FROM public.registros_servicio_adicionales a WHERE a.registro_servicio_id = p_registro_servicio_id AND a.activo = TRUE), 0) - descuento_cupon + monto_antipulgas
    WHERE id = p_registro_servicio_id;
    RETURN v_resultado;
END;
$$;

CREATE OR REPLACE FUNCTION public.registros_servicio_actualizar(
    p_id BIGINT,
    p_servicio_id BIGINT,
    p_peluquero_id BIGINT,
    p_tamano_id BIGINT,
    p_cupon_id UUID,
    p_heridas_visibles BOOLEAN,
    p_raspones BOOLEAN,
    p_piel_irritada BOOLEAN,
    p_costras BOOLEAN,
    p_inflamacion BOOLEAN,
    p_cojera BOOLEAN,
    p_dolor_al_tocar BOOLEAN,
    p_pulgas BOOLEAN,
    p_garrapatas BOOLEAN,
    p_piojos BOOLEAN,
    p_observaciones_ingreso TEXT,
    p_firma_ingreso_url TEXT,
    p_firma_entrega_url TEXT,
    p_notas_servicio TEXT,
    p_calificacion_satisfaccion SMALLINT,
    p_comentario_satisfaccion TEXT,
    p_precio_base NUMERIC(10, 2),
    p_descuento_cupon NUMERIC(10, 2),
    p_monto_final NUMERIC(10, 2),
    p_monto_pagado NUMERIC(10, 2),
    p_activo BOOLEAN,
    p_pagos JSONB DEFAULT NULL,
    p_motivo TEXT DEFAULT NULL
)
RETURNS public.registros_servicio
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    v_actor UUID;
    v_anterior public.registros_servicio;
    v_fila public.registros_servicio;
    v_cita_anterior public.citas;
    v_cita_nueva public.citas;
    v_mascota_anterior public.mascotas;
    v_mascota_nueva public.mascotas;
    v_precio NUMERIC(10, 2);
    v_suma NUMERIC(10, 2) := 0;
    v_pago RECORD;
    v_pagos_anteriores JSONB;
    v_pagos_nuevos JSONB;
    v_metodo_cupon_id BIGINT;
BEGIN
    v_actor := petstore_private.requerir_usuario_activo();
    PERFORM petstore_private.establecer_actor();

    SELECT rs.* INTO v_anterior
    FROM public.registros_servicio rs
    WHERE rs.id = p_id
    FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE = 'PN001', MESSAGE = 'REGISTRO_NO_ENCONTRADO'; END IF;

    SELECT * INTO v_cita_anterior FROM public.citas WHERE id = v_anterior.cita_id FOR UPDATE;
    PERFORM petstore_private.requerir_acceso_sucursal(v_cita_anterior.sucursal_id);
    SELECT * INTO v_mascota_anterior
    FROM public.mascotas WHERE id = v_cita_anterior.mascota_id FOR UPDATE;

    IF v_anterior.estado = 'completado' AND NOT petstore_private.es_admin_propietario() THEN
        RAISE EXCEPTION USING ERRCODE = 'PA001', MESSAGE = 'SOLO_ADMIN_PUEDE_EDITAR_COMPLETADO';
    END IF;
    IF v_anterior.estado = 'completado' AND p_pagos IS NULL THEN
        RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'PAGOS_REQUERIDOS_PARA_COMPLETADO';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.servicios s WHERE s.id = p_servicio_id AND s.activo = TRUE) THEN
        RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'SERVICIO_INACTIVO_O_INVALIDO';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.peluqueros p WHERE p.id = p_peluquero_id AND p.activo = TRUE) THEN
        RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'PELUQUERO_INACTIVO_O_INVALIDO';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.tamanos t WHERE t.id = p_tamano_id AND t.activo = TRUE) THEN
        RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'TAMANO_INACTIVO_O_INVALIDO';
    END IF;

    IF p_precio_base IS NOT NULL THEN
        SELECT CASE WHEN v_anterior.usar_promocion THEN COALESCE(ps.precio_promocional, ps.precio) ELSE ps.precio END INTO v_precio
        FROM public.precios_servicios ps
        WHERE ps.servicio_id = p_servicio_id AND ps.especie = v_mascota_anterior.especie AND ps.tamano_id = p_tamano_id AND ps.activo = TRUE;
        IF NOT FOUND OR v_precio IS DISTINCT FROM p_precio_base THEN
            RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'PRECIO_BASE_NO_COINCIDE';
        END IF;
    ELSIF v_anterior.estado = 'completado' THEN
        RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'PRECIO_BASE_REQUERIDO';
    END IF;

    IF p_descuento_cupon > p_precio_base + COALESCE((SELECT SUM(a.precio * a.cantidad) FROM public.registros_servicio_adicionales a WHERE a.registro_servicio_id = p_id AND a.activo = TRUE), 0) THEN
        RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'DESCUENTO_EXCEDE_SUBTOTAL';
    END IF;
    IF p_cupon_id IS NULL AND p_descuento_cupon <> 0 THEN
        RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'DESCUENTO_REQUIERE_CUPON';
    END IF;
    IF p_monto_final <> p_precio_base + COALESCE((SELECT SUM(a.precio * a.cantidad) FROM public.registros_servicio_adicionales a WHERE a.registro_servicio_id = p_id AND a.activo = TRUE), 0) - p_descuento_cupon + v_anterior.monto_antipulgas THEN
        RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'MONTO_FINAL_INVALIDO';
    END IF;

    UPDATE public.registros_servicio
    SET
        servicio_id = p_servicio_id,
        peluquero_id = p_peluquero_id,
        tamano_id = p_tamano_id,
        cupon_id = p_cupon_id,
        heridas_visibles = p_heridas_visibles,
        raspones = p_raspones,
        piel_irritada = p_piel_irritada,
        costras = p_costras,
        inflamacion = p_inflamacion,
        cojera = p_cojera,
        dolor_al_tocar = p_dolor_al_tocar,
        pulgas = p_pulgas,
        garrapatas = p_garrapatas,
        piojos = p_piojos,
        observaciones_ingreso = COALESCE(p_observaciones_ingreso, ''),
        firma_ingreso_url = p_firma_ingreso_url,
        firma_entrega_url = p_firma_entrega_url,
        notas_servicio = p_notas_servicio,
        calificacion_satisfaccion = p_calificacion_satisfaccion,
        comentario_satisfaccion = p_comentario_satisfaccion,
        precio_base = p_precio_base,
        descuento_cupon = p_descuento_cupon,
        monto_final = p_monto_final,
        monto_pagado = p_monto_pagado,
        activo = p_activo
    WHERE id = p_id
    RETURNING * INTO v_fila;

    UPDATE public.citas
    SET servicio_id = p_servicio_id, peluquero_id = p_peluquero_id
    WHERE id = v_cita_anterior.id
    RETURNING * INTO v_cita_nueva;

    UPDATE public.mascotas
    SET tamano_id = p_tamano_id
    WHERE id = v_mascota_anterior.id
    RETURNING * INTO v_mascota_nueva;

    IF p_pagos IS NOT NULL THEN
        IF JSONB_TYPEOF(p_pagos) <> 'array' THEN
            RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'PAGOS_DEBE_SER_ARREGLO';
        END IF;
        IF v_actor IS NULL THEN
            RAISE EXCEPTION USING ERRCODE = 'PA001', MESSAGE = 'USUARIO_REQUERIDO';
        END IF;

        SELECT COALESCE(JSONB_AGG(TO_JSONB(p) ORDER BY p.creado_en, p.id), '[]'::JSONB)
        INTO v_pagos_anteriores
        FROM public.pagos p
        WHERE p.registro_servicio_id = p_id AND p.activo = TRUE;

        UPDATE public.pagos SET activo = FALSE
        WHERE registro_servicio_id = p_id AND activo = TRUE;

        IF p_monto_final = 0 THEN
            SELECT cs.metodo_pago_cupon_id INTO v_metodo_cupon_id
            FROM public.configuracion_sistema cs
            INNER JOIN public.metodos_pago mp ON mp.id = cs.metodo_pago_cupon_id AND mp.activo = TRUE
            WHERE cs.id = 1;
            IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE = 'PN001', MESSAGE = 'METODO_PAGO_CUPON_NO_ENCONTRADO'; END IF;
            INSERT INTO public.pagos(registro_servicio_id, metodo_pago_id, monto, creado_por_usuario_id, activo)
            VALUES (p_id, v_metodo_cupon_id, 0.00, v_actor, TRUE);
            v_suma := 0.00;
        ELSE
            FOR v_pago IN
                SELECT * FROM JSONB_TO_RECORDSET(p_pagos)
                AS x(metodo_pago_id BIGINT, monto NUMERIC(10, 2))
            LOOP
                IF v_pago.metodo_pago_id IS NULL OR v_pago.monto IS NULL OR v_pago.monto < 0 THEN
                    RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'PAGO_INVALIDO';
                END IF;
                IF NOT EXISTS (
                    SELECT 1 FROM public.metodos_pago mp
                    WHERE mp.id = v_pago.metodo_pago_id AND mp.activo = TRUE
                ) THEN
                    RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'METODO_PAGO_INACTIVO_O_INVALIDO';
                END IF;
                INSERT INTO public.pagos(registro_servicio_id, metodo_pago_id, monto, creado_por_usuario_id, activo)
                VALUES (p_id, v_pago.metodo_pago_id, v_pago.monto, v_actor, TRUE);
                v_suma := v_suma + v_pago.monto;
            END LOOP;
        END IF;

        IF v_suma <> p_monto_pagado THEN
            RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'MONTO_PAGADO_NO_COINCIDE';
        END IF;
        IF v_anterior.estado = 'completado' AND v_suma <> p_monto_final THEN
            RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'TOTAL_PAGOS_INVALIDO';
        END IF;

        SELECT COALESCE(JSONB_AGG(TO_JSONB(p) ORDER BY p.creado_en, p.id), '[]'::JSONB)
        INTO v_pagos_nuevos
        FROM public.pagos p
        WHERE p.registro_servicio_id = p_id AND p.activo = TRUE;

        PERFORM petstore_private.auditar_cambio(
            'pagos', p_id::TEXT, 'reemplazar_lista',
            JSONB_BUILD_OBJECT('pagos', v_pagos_anteriores),
            JSONB_BUILD_OBJECT('pagos', v_pagos_nuevos),
            v_cita_anterior.sucursal_id,
            p_motivo
        );
    END IF;

    PERFORM petstore_private.auditar_cambio(
        'registros_servicio', p_id::TEXT, 'actualizar',
        TO_JSONB(v_anterior), TO_JSONB(v_fila), v_cita_anterior.sucursal_id, p_motivo
    );
    PERFORM petstore_private.auditar_cambio(
        'citas', v_cita_nueva.id::TEXT, 'sincronizar_registro_servicio',
        TO_JSONB(v_cita_anterior), TO_JSONB(v_cita_nueva), v_cita_nueva.sucursal_id, p_motivo
    );
    PERFORM petstore_private.auditar_cambio(
        'mascotas', v_mascota_nueva.id::TEXT, 'actualizar',
        TO_JSONB(v_mascota_anterior), TO_JSONB(v_mascota_nueva), NULL, p_motivo
    );

    RETURN v_fila;
EXCEPTION
    WHEN unique_violation THEN
        RAISE EXCEPTION USING ERRCODE = 'PC001', MESSAGE = 'CONFLICTO_DE_DATOS';
    WHEN foreign_key_violation OR check_violation OR not_null_violation OR invalid_text_representation THEN
        RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'DATOS_INVALIDOS';
END;
$$;

CREATE OR REPLACE FUNCTION public.registros_servicio_completar(
    p_registro_servicio_id BIGINT,
    p_servicio_id BIGINT,
    p_peluquero_id BIGINT,
    p_tamano_id BIGINT,
    p_cupon_id UUID,
    p_firma_entrega_url TEXT,
    p_notas_servicio TEXT,
    p_calificacion_satisfaccion SMALLINT,
    p_comentario_satisfaccion TEXT,
    p_precio_base NUMERIC(10, 2),
    p_descuento_cupon NUMERIC(10, 2),
    p_monto_final NUMERIC(10, 2),
    p_monto_pagado NUMERIC(10, 2),
    p_pagos JSONB
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    v_actor UUID;
    v_anterior public.registros_servicio;
    v_fila public.registros_servicio;
    v_cita_anterior public.citas;
    v_cita_nueva public.citas;
    v_mascota_anterior public.mascotas;
    v_mascota_nueva public.mascotas;
    v_precio NUMERIC(10, 2);
    v_pago RECORD;
    v_suma NUMERIC(10, 2) := 0;
    v_metodo_cupon_id BIGINT;
    v_pagos_anteriores JSONB;
    v_pagos_nuevos JSONB;
BEGIN
    v_actor := petstore_private.requerir_usuario_activo();
    PERFORM petstore_private.establecer_actor();
    PERFORM SET_CONFIG('app.flujo_registro_servicio', 'completar', TRUE);
    IF v_actor IS NULL THEN
        RAISE EXCEPTION USING ERRCODE = 'PA001', MESSAGE = 'USUARIO_REQUERIDO';
    END IF;

    SELECT * INTO v_anterior
    FROM public.registros_servicio
    WHERE id = p_registro_servicio_id
    FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE = 'PN001', MESSAGE = 'REGISTRO_NO_ENCONTRADO'; END IF;
    IF v_anterior.estado <> 'en_progreso' THEN
        RAISE EXCEPTION USING ERRCODE = 'PE001', MESSAGE = 'REGISTRO_NO_ESTA_EN_PROGRESO';
    END IF;

    SELECT * INTO v_cita_anterior FROM public.citas WHERE id = v_anterior.cita_id FOR UPDATE;
    PERFORM petstore_private.requerir_acceso_sucursal(v_cita_anterior.sucursal_id);
    SELECT * INTO v_mascota_anterior FROM public.mascotas WHERE id = v_cita_anterior.mascota_id FOR UPDATE;

    IF NOT EXISTS (SELECT 1 FROM public.servicios s WHERE s.id = p_servicio_id AND s.activo = TRUE) THEN
        RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'SERVICIO_INACTIVO_O_INVALIDO';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.peluqueros p WHERE p.id = p_peluquero_id AND p.activo = TRUE) THEN
        RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'PELUQUERO_INACTIVO_O_INVALIDO';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.tamanos t WHERE t.id = p_tamano_id AND t.activo = TRUE) THEN
        RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'TAMANO_INACTIVO_O_INVALIDO';
    END IF;

    SELECT CASE WHEN v_anterior.usar_promocion THEN COALESCE(ps.precio_promocional, ps.precio) ELSE ps.precio END INTO v_precio
    FROM public.precios_servicios ps
    WHERE ps.servicio_id = p_servicio_id AND ps.especie = v_mascota_anterior.especie AND ps.tamano_id = p_tamano_id AND ps.activo = TRUE;
    IF NOT FOUND OR v_precio IS DISTINCT FROM p_precio_base THEN
        RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'PRECIO_BASE_NO_COINCIDE';
    END IF;

    IF p_descuento_cupon > p_precio_base + COALESCE((SELECT SUM(a.precio * a.cantidad) FROM public.registros_servicio_adicionales a WHERE a.registro_servicio_id = p_registro_servicio_id AND a.activo = TRUE), 0) THEN
        RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'DESCUENTO_EXCEDE_SUBTOTAL';
    END IF;
    IF p_cupon_id IS NULL AND p_descuento_cupon <> 0 THEN
        RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'DESCUENTO_REQUIERE_CUPON';
    END IF;
    IF p_monto_final <> p_precio_base + COALESCE((SELECT SUM(a.precio * a.cantidad) FROM public.registros_servicio_adicionales a WHERE a.registro_servicio_id = p_registro_servicio_id AND a.activo = TRUE), 0) - p_descuento_cupon + v_anterior.monto_antipulgas THEN
        RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'MONTO_FINAL_INVALIDO';
    END IF;
    IF p_monto_pagado <> p_monto_final THEN
        RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'MONTO_PAGADO_NO_COINCIDE';
    END IF;
    IF p_pagos IS NULL OR JSONB_TYPEOF(p_pagos) <> 'array' THEN
        RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'PAGOS_DEBE_SER_ARREGLO';
    END IF;

    SELECT COALESCE(JSONB_AGG(TO_JSONB(p) ORDER BY p.creado_en, p.id), '[]'::JSONB)
    INTO v_pagos_anteriores
    FROM public.pagos p
    WHERE p.registro_servicio_id = p_registro_servicio_id AND p.activo = TRUE;

    UPDATE public.pagos SET activo = FALSE
    WHERE registro_servicio_id = p_registro_servicio_id AND activo = TRUE;

    IF p_monto_final = 0 THEN
        SELECT cs.metodo_pago_cupon_id INTO v_metodo_cupon_id
        FROM public.configuracion_sistema cs
        INNER JOIN public.metodos_pago mp ON mp.id = cs.metodo_pago_cupon_id AND mp.activo = TRUE
        WHERE cs.id = 1;
        IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE = 'PN001', MESSAGE = 'METODO_PAGO_CUPON_NO_ENCONTRADO'; END IF;
        INSERT INTO public.pagos(registro_servicio_id, metodo_pago_id, monto, creado_por_usuario_id, activo)
        VALUES (p_registro_servicio_id, v_metodo_cupon_id, 0.00, v_actor, TRUE);
        v_suma := 0.00;
    ELSE
        FOR v_pago IN
            SELECT * FROM JSONB_TO_RECORDSET(p_pagos)
            AS x(metodo_pago_id BIGINT, monto NUMERIC(10, 2))
        LOOP
            IF v_pago.metodo_pago_id IS NULL OR v_pago.monto IS NULL OR v_pago.monto < 0 THEN
                RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'PAGO_INVALIDO';
            END IF;
            IF NOT EXISTS (
                SELECT 1 FROM public.metodos_pago mp
                WHERE mp.id = v_pago.metodo_pago_id AND mp.activo = TRUE
            ) THEN
                RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'METODO_PAGO_INACTIVO_O_INVALIDO';
            END IF;
            INSERT INTO public.pagos(registro_servicio_id, metodo_pago_id, monto, creado_por_usuario_id, activo)
            VALUES (p_registro_servicio_id, v_pago.metodo_pago_id, v_pago.monto, v_actor, TRUE);
            v_suma := v_suma + v_pago.monto;
        END LOOP;
    END IF;

    IF v_suma <> p_monto_final OR v_suma <> p_monto_pagado THEN
        RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'TOTAL_PAGOS_INVALIDO';
    END IF;

    UPDATE public.registros_servicio
    SET
        servicio_id = p_servicio_id,
        peluquero_id = p_peluquero_id,
        tamano_id = p_tamano_id,
        cupon_id = p_cupon_id,
        firma_entrega_url = p_firma_entrega_url,
        notas_servicio = p_notas_servicio,
        calificacion_satisfaccion = p_calificacion_satisfaccion,
        comentario_satisfaccion = p_comentario_satisfaccion,
        precio_base = p_precio_base,
        descuento_cupon = p_descuento_cupon,
        monto_final = p_monto_final,
        monto_pagado = p_monto_pagado,
        estado = 'completado'
    WHERE id = p_registro_servicio_id
    RETURNING * INTO v_fila;

    UPDATE public.citas
    SET servicio_id = p_servicio_id, peluquero_id = p_peluquero_id
    WHERE id = v_cita_anterior.id
    RETURNING * INTO v_cita_nueva;

    UPDATE public.mascotas
    SET tamano_id = p_tamano_id
    WHERE id = v_mascota_anterior.id
    RETURNING * INTO v_mascota_nueva;

    SELECT COALESCE(JSONB_AGG(TO_JSONB(p) ORDER BY p.creado_en, p.id), '[]'::JSONB)
    INTO v_pagos_nuevos
    FROM public.pagos p
    WHERE p.registro_servicio_id = p_registro_servicio_id AND p.activo = TRUE;

    PERFORM petstore_private.auditar_cambio(
        'registros_servicio', p_registro_servicio_id::TEXT, 'completar',
        TO_JSONB(v_anterior), TO_JSONB(v_fila), v_cita_anterior.sucursal_id, NULL
    );
    PERFORM petstore_private.auditar_cambio(
        'pagos', p_registro_servicio_id::TEXT, 'reemplazar_lista',
        JSONB_BUILD_OBJECT('pagos', v_pagos_anteriores),
        JSONB_BUILD_OBJECT('pagos', v_pagos_nuevos),
        v_cita_anterior.sucursal_id, NULL
    );
    PERFORM petstore_private.auditar_cambio(
        'citas', v_cita_nueva.id::TEXT, 'sincronizar_registro_servicio',
        TO_JSONB(v_cita_anterior), TO_JSONB(v_cita_nueva), v_cita_nueva.sucursal_id, NULL
    );
    PERFORM petstore_private.auditar_cambio(
        'mascotas', v_mascota_nueva.id::TEXT, 'actualizar',
        TO_JSONB(v_mascota_anterior), TO_JSONB(v_mascota_nueva), NULL, NULL
    );

    RETURN JSONB_BUILD_OBJECT(
        'registro_servicio', TO_JSONB(v_fila),
        'cita', TO_JSONB(v_cita_nueva),
        'mascota', TO_JSONB(v_mascota_nueva),
        'pagos', v_pagos_nuevos
    );
EXCEPTION
    WHEN unique_violation THEN
        RAISE EXCEPTION USING ERRCODE = 'PC001', MESSAGE = 'CONFLICTO_DE_DATOS';
    WHEN foreign_key_violation OR check_violation OR not_null_violation OR invalid_text_representation THEN
        RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'DATOS_INVALIDOS';
END;
$$;
