CREATE OR REPLACE FUNCTION public.sucursales_actualizar(
    p_id BIGINT,
    p_nombre TEXT,
    p_direccion TEXT,
    p_telefono TEXT,
    p_activo BOOLEAN
)
RETURNS public.sucursales
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    v_anterior public.sucursales;
    v_fila public.sucursales;
BEGIN
    PERFORM petstore_private.requerir_admin_propietario();
    PERFORM petstore_private.establecer_actor();

    SELECT t.* INTO v_anterior
    FROM public.sucursales t
    WHERE t.id = p_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION USING ERRCODE = 'PN001', MESSAGE = 'REGISTRO_NO_ENCONTRADO';
    END IF;

    UPDATE public.sucursales
    SET
        nombre = BTRIM(p_nombre),
        direccion = BTRIM(p_direccion),
        telefono = BTRIM(p_telefono),
        activo = p_activo
    WHERE id = p_id
    RETURNING * INTO v_fila;

    RETURN v_fila;
EXCEPTION
    WHEN unique_violation THEN
        RAISE EXCEPTION USING ERRCODE = 'PC001', MESSAGE = 'CONFLICTO_DE_DATOS';
    WHEN foreign_key_violation OR check_violation OR not_null_violation OR invalid_text_representation THEN
        RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'DATOS_INVALIDOS';
END;
$$;
