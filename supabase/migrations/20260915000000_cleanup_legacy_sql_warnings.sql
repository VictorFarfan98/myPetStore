CREATE OR REPLACE FUNCTION public.paquetes_actualizar(p_id BIGINT, p_nombre TEXT, p_precio NUMERIC, p_vigencia_dias INTEGER, p_servicios JSONB)
RETURNS public.paquetes
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    v_anterior public.paquetes;
    v_fila public.paquetes;
    v_servicios_anteriores JSONB;
    v_item RECORD;
BEGIN
    PERFORM petstore_private.requerir_admin_propietario();
    PERFORM petstore_private.establecer_actor();

    SELECT * INTO v_anterior FROM public.paquetes WHERE id = p_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION USING ERRCODE = 'PN001', MESSAGE = 'PAQUETE_NO_ENCONTRADO';
    END IF;

    IF BTRIM(COALESCE(p_nombre, '')) = ''
       OR p_precio IS NULL OR p_precio <= 0
       OR p_vigencia_dias IS NULL OR p_vigencia_dias < 1
       OR p_servicios IS NULL OR COALESCE(JSONB_TYPEOF(p_servicios), '') <> 'array'
       OR JSONB_ARRAY_LENGTH(CASE WHEN JSONB_TYPEOF(p_servicios) = 'array' THEN p_servicios ELSE '[]'::JSONB END) = 0 THEN
        RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'DATOS_INVALIDOS';
    END IF;

    IF EXISTS (
        SELECT 1 FROM JSONB_TO_RECORDSET(p_servicios) AS x(servicio_id BIGINT, cantidad INTEGER)
        WHERE servicio_id IS NULL OR cantidad IS NULL OR cantidad < 1
    ) OR (
        SELECT COUNT(*) FROM JSONB_TO_RECORDSET(p_servicios) AS x(servicio_id BIGINT, cantidad INTEGER)
    ) <> (
        SELECT COUNT(DISTINCT servicio_id) FROM JSONB_TO_RECORDSET(p_servicios) AS x(servicio_id BIGINT, cantidad INTEGER)
    ) THEN
        RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'SERVICIOS_DEL_PAQUETE_INVALIDOS';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM JSONB_TO_RECORDSET(p_servicios) AS x(servicio_id BIGINT, cantidad INTEGER)
        LEFT JOIN public.servicios s ON s.id = x.servicio_id
        WHERE s.id IS NULL OR s.activo = FALSE OR s.es_adicional = TRUE
    ) THEN
        RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'SERVICIO_DEL_PAQUETE_INVALIDO';
    END IF;

    SELECT COALESCE(JSONB_AGG(JSONB_BUILD_OBJECT(
        'servicio_id', ps.servicio_id,
        'servicio_nombre', s.nombre,
        'cantidad', ps.cantidad
    ) ORDER BY s.nombre), '[]'::JSONB)
    INTO v_servicios_anteriores
    FROM public.paquetes_servicios ps
    INNER JOIN public.servicios s ON s.id = ps.servicio_id
    WHERE ps.paquete_id = p_id;

    UPDATE public.paquetes
    SET nombre = BTRIM(p_nombre), precio = p_precio, vigencia_dias = p_vigencia_dias,
        actualizado_en = CURRENT_TIMESTAMP
    WHERE id = p_id
    RETURNING * INTO v_fila;

    DELETE FROM public.paquetes_servicios WHERE paquete_id = p_id;
    FOR v_item IN SELECT * FROM JSONB_TO_RECORDSET(p_servicios) AS x(servicio_id BIGINT, cantidad INTEGER) LOOP
        INSERT INTO public.paquetes_servicios (paquete_id, servicio_id, cantidad)
        VALUES (p_id, v_item.servicio_id, v_item.cantidad);
    END LOOP;

    PERFORM petstore_private.auditar_cambio(
        'paquetes', p_id::TEXT, 'actualizar',
        TO_JSONB(v_anterior) || JSONB_BUILD_OBJECT('servicios', v_servicios_anteriores),
        TO_JSONB(v_fila) || JSONB_BUILD_OBJECT('servicios', p_servicios), NULL, NULL
    );
    RETURN v_fila;
EXCEPTION
    WHEN unique_violation THEN
        RAISE EXCEPTION USING ERRCODE = 'PC001', MESSAGE = 'PAQUETE_YA_EXISTE';
    WHEN check_violation OR foreign_key_violation OR not_null_violation THEN
        RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'DATOS_INVALIDOS';
END;
$$;

CREATE OR REPLACE FUNCTION public.paquetes_asignar(p_paquete_id BIGINT, p_cliente_id BIGINT)
RETURNS JSONB
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    v_actor UUID;
    v_paquete public.paquetes;
    v_cliente public.clientes;
    v_asignacion public.paquetes_asignaciones;
    v_servicios_incluidos JSONB;
    v_item RECORD;
    v_fecha_expiracion DATE;
    v_cupones_generados INTEGER := 0;
    v_constraint TEXT;
    v_table TEXT;
    v_column TEXT;
    v_detail TEXT;
BEGIN
    v_actor := petstore_private.requerir_admin_propietario();
    PERFORM petstore_private.establecer_actor();

    SELECT * INTO v_paquete FROM public.paquetes WHERE id = p_paquete_id FOR UPDATE;
    IF NOT FOUND OR NOT v_paquete.activo THEN
        RAISE EXCEPTION USING ERRCODE = 'PN001', MESSAGE = 'PAQUETE_NO_ENCONTRADO';
    END IF;

    SELECT * INTO v_cliente FROM public.clientes WHERE id = p_cliente_id AND activo = TRUE FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION USING ERRCODE = 'PN001', MESSAGE = 'CLIENTE_NO_ENCONTRADO';
    END IF;

    SELECT COALESCE(JSONB_AGG(JSONB_BUILD_OBJECT(
        'servicio_id', ps.servicio_id,
        'servicio_nombre', s.nombre,
        'cantidad', ps.cantidad
    ) ORDER BY s.nombre), '[]'::JSONB)
    INTO v_servicios_incluidos
    FROM public.paquetes_servicios ps
    INNER JOIN public.servicios s ON s.id = ps.servicio_id
    WHERE ps.paquete_id = v_paquete.id;

    v_fecha_expiracion := (CURRENT_TIMESTAMP AT TIME ZONE 'America/Guatemala')::DATE + v_paquete.vigencia_dias;

    INSERT INTO public.paquetes_asignaciones (
        paquete_id, cliente_id, precio_pagado, fecha_expiracion,
        servicios_incluidos, asignado_por_usuario_id
    )
    VALUES (
        v_paquete.id, v_cliente.id, v_paquete.precio, v_fecha_expiracion,
        v_servicios_incluidos, v_actor
    )
    RETURNING * INTO v_asignacion;

    FOR v_item IN
        SELECT x.servicio_id, x.cantidad, x.servicio_nombre
        FROM JSONB_TO_RECORDSET(v_servicios_incluidos)
            AS x(servicio_id BIGINT, servicio_nombre TEXT, cantidad INTEGER)
    LOOP
        INSERT INTO public.cupones (
            id, nombre, cliente_id, servicio_id, tipo_descuento, valor,
            fecha_expiracion, activo, uso_unico, origen,
            paquete_asignacion_id, creado_por_usuario_id
        )
        SELECT
            GEN_RANDOM_UUID(), v_paquete.nombre || ' · ' || v_item.servicio_nombre,
            v_cliente.id, v_item.servicio_id, 'porcentaje', 100,
            v_fecha_expiracion, TRUE, TRUE, 'paquete', v_asignacion.id, v_actor
        FROM GENERATE_SERIES(1, v_item.cantidad);
        v_cupones_generados := v_cupones_generados + v_item.cantidad;
    END LOOP;

    PERFORM petstore_private.auditar_cambio(
        'paquete_asignacion', v_asignacion.id::TEXT, 'asignar', NULL,
        TO_JSONB(v_asignacion) || JSONB_BUILD_OBJECT(
            'paquete_nombre', v_paquete.nombre,
            'cliente_nombre', v_cliente.nombre,
            'cupones_generados', v_cupones_generados
        ), NULL, NULL
    );

    RETURN JSONB_BUILD_OBJECT('asignacion', TO_JSONB(v_asignacion), 'cupones_generados', v_cupones_generados);
EXCEPTION
    WHEN check_violation OR foreign_key_violation OR not_null_violation THEN
        GET STACKED DIAGNOSTICS
            v_constraint = CONSTRAINT_NAME,
            v_table = TABLE_NAME,
            v_column = COLUMN_NAME,
            v_detail = PG_EXCEPTION_DETAIL;
        RAISE LOG 'paquetes_asignar DATOS_INVALIDOS: paquete_id=%, cliente_id=%, tabla=%, columna=%, constraint=%, detalle=%',
            p_paquete_id, p_cliente_id, v_table, v_column, v_constraint, v_detail;
        RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'DATOS_INVALIDOS';
END;
$$;

CREATE OR REPLACE FUNCTION public.peluqueros_actualizar(p_id BIGINT, p_nombre TEXT, p_telefono TEXT, p_color_calendario TEXT, p_activo BOOLEAN)
RETURNS public.peluqueros
LANGUAGE plpgsql SET search_path = ''
AS $$
DECLARE v_fila public.peluqueros;
BEGIN
    PERFORM petstore_private.requerir_admin_propietario();
    PERFORM petstore_private.establecer_actor();
    PERFORM 1 FROM public.peluqueros t WHERE t.id = p_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE = 'PN001', MESSAGE = 'REGISTRO_NO_ENCONTRADO'; END IF;
    UPDATE public.peluqueros
    SET nombre = BTRIM(p_nombre), telefono = BTRIM(p_telefono), color_calendario = BTRIM(p_color_calendario), activo = p_activo
    WHERE id = p_id RETURNING * INTO v_fila;
    RETURN v_fila;
EXCEPTION
    WHEN unique_violation THEN RAISE EXCEPTION USING ERRCODE = 'PC001', MESSAGE = 'CONFLICTO_DE_DATOS';
    WHEN foreign_key_violation OR check_violation OR not_null_violation OR invalid_text_representation THEN RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'DATOS_INVALIDOS';
END;
$$;

CREATE OR REPLACE FUNCTION public.peluqueros_eliminar(p_id BIGINT)
RETURNS public.peluqueros
LANGUAGE plpgsql SET search_path = ''
AS $$
DECLARE v_fila public.peluqueros;
BEGIN
    PERFORM petstore_private.requerir_admin_propietario();
    PERFORM petstore_private.establecer_actor();
    PERFORM 1 FROM public.peluqueros t WHERE t.id = p_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE = 'PN001', MESSAGE = 'REGISTRO_NO_ENCONTRADO'; END IF;
    UPDATE public.peluqueros SET activo = FALSE WHERE id = p_id RETURNING * INTO v_fila;
    RETURN v_fila;
END;
$$;

CREATE OR REPLACE FUNCTION public.precios_servicios_actualizar(p_servicio_id BIGINT, p_especie public.especie_mascota, p_tamano_id BIGINT, p_precio NUMERIC, p_precio_promocional NUMERIC, p_duracion_minutos INTEGER, p_activo BOOLEAN)
RETURNS public.precios_servicios
LANGUAGE plpgsql SET search_path = ''
AS $$
DECLARE v_fila public.precios_servicios;
BEGIN
    PERFORM petstore_private.requerir_admin_propietario();
    PERFORM petstore_private.establecer_actor();
    IF EXISTS (SELECT 1 FROM public.servicios WHERE id = p_servicio_id AND es_adicional = TRUE) THEN
        RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'LOS_ADICIONALES_USAN_PRECIO_DIRECTO';
    END IF;
    PERFORM 1 FROM public.precios_servicios t WHERE t.servicio_id = p_servicio_id AND t.especie = p_especie AND t.tamano_id = p_tamano_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE = 'PN001', MESSAGE = 'REGISTRO_NO_ENCONTRADO'; END IF;
    UPDATE public.precios_servicios
    SET precio = p_precio, precio_promocional = p_precio_promocional, duracion_minutos = p_duracion_minutos, activo = p_activo
    WHERE servicio_id = p_servicio_id AND especie = p_especie AND tamano_id = p_tamano_id RETURNING * INTO v_fila;
    RETURN v_fila;
EXCEPTION
    WHEN unique_violation THEN RAISE EXCEPTION USING ERRCODE = 'PC001', MESSAGE = 'CONFLICTO_DE_DATOS';
    WHEN foreign_key_violation OR check_violation OR not_null_violation OR invalid_text_representation THEN RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'DATOS_INVALIDOS';
END;
$$;

CREATE OR REPLACE FUNCTION public.precios_servicios_eliminar(p_servicio_id BIGINT, p_especie public.especie_mascota, p_tamano_id BIGINT)
RETURNS public.precios_servicios
LANGUAGE plpgsql SET search_path = ''
AS $$
DECLARE v_fila public.precios_servicios;
BEGIN
    PERFORM petstore_private.requerir_admin_propietario();
    PERFORM petstore_private.establecer_actor();
    PERFORM 1 FROM public.precios_servicios t WHERE t.servicio_id = p_servicio_id AND t.especie = p_especie AND t.tamano_id = p_tamano_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE = 'PN001', MESSAGE = 'REGISTRO_NO_ENCONTRADO'; END IF;
    UPDATE public.precios_servicios SET activo = FALSE
    WHERE servicio_id = p_servicio_id AND especie = p_especie AND tamano_id = p_tamano_id RETURNING * INTO v_fila;
    RETURN v_fila;
END;
$$;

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
    SET monto_final = precio_base + COALESCE((SELECT SUM(a.precio * a.cantidad) FROM public.registros_servicio_adicionales a WHERE a.registro_servicio_id = p_registro_servicio_id AND a.activo = TRUE), 0) - descuento_cupon
    WHERE id = p_registro_servicio_id;
    RETURN v_resultado;
END;
$$;

CREATE OR REPLACE FUNCTION public.servicios_actualizar(p_id BIGINT, p_nombre TEXT, p_intervalo_recordatorio_dias INTEGER, p_duracion_minutos INTEGER, p_es_adicional BOOLEAN, p_precio NUMERIC, p_activo BOOLEAN)
RETURNS public.servicios
LANGUAGE plpgsql SET search_path = ''
AS $$
DECLARE v_fila public.servicios;
BEGIN
    PERFORM petstore_private.requerir_admin_propietario();
    PERFORM petstore_private.establecer_actor();
    IF p_es_adicional AND (p_precio IS NULL OR p_precio < 0) THEN RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'PRECIO_ADICIONAL_REQUERIDO'; END IF;
    IF NOT p_es_adicional AND (p_duracion_minutos IS NULL OR p_duracion_minutos < 1) THEN RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'DURACION_SERVICIO_REQUERIDA'; END IF;
    PERFORM 1 FROM public.servicios t WHERE t.id = p_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE = 'PN001', MESSAGE = 'REGISTRO_NO_ENCONTRADO'; END IF;
    UPDATE public.servicios
    SET nombre = BTRIM(p_nombre), intervalo_recordatorio_dias = p_intervalo_recordatorio_dias,
        duracion_minutos = CASE WHEN p_es_adicional THEN NULL ELSE p_duracion_minutos END,
        es_adicional = p_es_adicional, precio = CASE WHEN p_es_adicional THEN p_precio ELSE NULL END, activo = p_activo
    WHERE id = p_id RETURNING * INTO v_fila;
    RETURN v_fila;
EXCEPTION
    WHEN unique_violation THEN RAISE EXCEPTION USING ERRCODE = 'PC001', MESSAGE = 'CONFLICTO_DE_DATOS';
    WHEN foreign_key_violation OR check_violation OR not_null_violation OR invalid_text_representation THEN RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'DATOS_INVALIDOS';
END;
$$;

CREATE OR REPLACE FUNCTION public.servicios_eliminar(p_id BIGINT)
RETURNS public.servicios
LANGUAGE plpgsql SET search_path = ''
AS $$
DECLARE v_fila public.servicios;
BEGIN
    PERFORM petstore_private.requerir_admin_propietario();
    PERFORM petstore_private.establecer_actor();
    PERFORM 1 FROM public.servicios t WHERE t.id = p_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE = 'PN001', MESSAGE = 'REGISTRO_NO_ENCONTRADO'; END IF;
    UPDATE public.servicios SET activo = FALSE WHERE id = p_id RETURNING * INTO v_fila;
    RETURN v_fila;
END;
$$;

CREATE OR REPLACE FUNCTION public.sucursales_actualizar(p_id BIGINT, p_nombre TEXT, p_direccion TEXT, p_telefono TEXT, p_activo BOOLEAN)
RETURNS public.sucursales
LANGUAGE plpgsql SET search_path = ''
AS $$
DECLARE v_fila public.sucursales;
BEGIN
    PERFORM petstore_private.requerir_admin_propietario();
    PERFORM petstore_private.establecer_actor();
    PERFORM 1 FROM public.sucursales t WHERE t.id = p_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE = 'PN001', MESSAGE = 'REGISTRO_NO_ENCONTRADO'; END IF;
    UPDATE public.sucursales
    SET nombre = BTRIM(p_nombre), direccion = BTRIM(p_direccion), telefono = BTRIM(p_telefono), activo = p_activo
    WHERE id = p_id RETURNING * INTO v_fila;
    RETURN v_fila;
EXCEPTION
    WHEN unique_violation THEN RAISE EXCEPTION USING ERRCODE = 'PC001', MESSAGE = 'CONFLICTO_DE_DATOS';
    WHEN foreign_key_violation OR check_violation OR not_null_violation OR invalid_text_representation THEN RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'DATOS_INVALIDOS';
END;
$$;

CREATE OR REPLACE FUNCTION public.sucursales_eliminar(p_id BIGINT)
RETURNS public.sucursales
LANGUAGE plpgsql SET search_path = ''
AS $$
DECLARE v_fila public.sucursales;
BEGIN
    PERFORM petstore_private.requerir_admin_propietario();
    PERFORM petstore_private.establecer_actor();
    PERFORM 1 FROM public.sucursales t WHERE t.id = p_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE = 'PN001', MESSAGE = 'REGISTRO_NO_ENCONTRADO'; END IF;
    UPDATE public.sucursales SET activo = FALSE WHERE id = p_id RETURNING * INTO v_fila;
    RETURN v_fila;
END;
$$;

CREATE OR REPLACE FUNCTION public.tamanos_actualizar(p_id BIGINT, p_especie public.especie_mascota, p_nombre TEXT, p_activo BOOLEAN)
RETURNS public.tamanos
LANGUAGE plpgsql SET search_path = ''
AS $$
DECLARE v_fila public.tamanos;
BEGIN
    PERFORM petstore_private.requerir_admin_propietario();
    PERFORM petstore_private.establecer_actor();
    IF EXISTS (SELECT 1 FROM public.mascotas m WHERE m.tamano_id = p_id AND m.especie <> p_especie) THEN
        RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'CLASIFICACION_EN_USO_POR_OTRA_ESPECIE';
    END IF;
    PERFORM 1 FROM public.tamanos t WHERE t.id = p_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE = 'PN001', MESSAGE = 'REGISTRO_NO_ENCONTRADO'; END IF;
    UPDATE public.tamanos SET especie = p_especie, nombre = BTRIM(p_nombre), activo = p_activo WHERE id = p_id RETURNING * INTO v_fila;
    RETURN v_fila;
EXCEPTION
    WHEN unique_violation THEN RAISE EXCEPTION USING ERRCODE = 'PC001', MESSAGE = 'CONFLICTO_DE_DATOS';
    WHEN foreign_key_violation OR check_violation OR not_null_violation OR invalid_text_representation THEN RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'DATOS_INVALIDOS';
END;
$$;

CREATE OR REPLACE FUNCTION public.tamanos_eliminar(p_id BIGINT)
RETURNS public.tamanos
LANGUAGE plpgsql SET search_path = ''
AS $$
DECLARE v_fila public.tamanos;
BEGIN
    PERFORM petstore_private.requerir_admin_propietario();
    PERFORM petstore_private.establecer_actor();
    PERFORM 1 FROM public.tamanos t WHERE t.id = p_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE = 'PN001', MESSAGE = 'REGISTRO_NO_ENCONTRADO'; END IF;
    UPDATE public.tamanos SET activo = FALSE WHERE id = p_id RETURNING * INTO v_fila;
    RETURN v_fila;
END;
$$;
