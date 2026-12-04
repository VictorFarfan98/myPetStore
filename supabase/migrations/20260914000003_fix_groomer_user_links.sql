CREATE OR REPLACE FUNCTION public.peluqueros_vincular_usuario(p_peluquero_id BIGINT, p_usuario_id UUID)
RETURNS public.peluqueros
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE v_fila public.peluqueros;
BEGIN
    PERFORM petstore_private.requerir_admin_propietario();
    IF p_usuario_id IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM public.usuarios u
        WHERE u.id = p_usuario_id AND u.rol::TEXT = 'groomer'
    ) THEN
        RAISE EXCEPTION USING ERRCODE = 'PV001', MESSAGE = 'USUARIO_DEBE_SER_GROOMER';
    END IF;
    IF p_usuario_id IS NOT NULL THEN
        UPDATE public.peluqueros
        SET usuario_id = NULL
        WHERE usuario_id = p_usuario_id AND id <> p_peluquero_id;
    END IF;
    UPDATE public.peluqueros
    SET usuario_id = p_usuario_id
    WHERE id = p_peluquero_id
    RETURNING * INTO v_fila;
    IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE = 'PN001', MESSAGE = 'REGISTRO_NO_ENCONTRADO'; END IF;
    RETURN v_fila;
EXCEPTION
    WHEN unique_violation THEN
        RAISE EXCEPTION USING ERRCODE = 'PC001', MESSAGE = 'GROOMER_YA_VINCULADO';
END;
$$;

CREATE OR REPLACE FUNCTION petstore_private.desvincular_groomer_si_cambia_rol()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF NEW.rol::TEXT <> 'groomer' THEN
        UPDATE public.peluqueros SET usuario_id = NULL WHERE usuario_id = NEW.id;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS usuarios_desvincular_groomer ON public.usuarios;
CREATE TRIGGER usuarios_desvincular_groomer
AFTER UPDATE OF rol ON public.usuarios
FOR EACH ROW
WHEN (NEW.rol::TEXT <> 'groomer')
EXECUTE FUNCTION petstore_private.desvincular_groomer_si_cambia_rol();
