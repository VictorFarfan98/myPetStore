CREATE OR REPLACE FUNCTION public.sincronizar_montos_registro_servicio()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_precio NUMERIC(10, 2);
BEGIN
    IF TG_OP = 'UPDATE'
       AND NEW.servicio_id IS NOT DISTINCT FROM OLD.servicio_id
       AND NEW.tamano_id IS NOT DISTINCT FROM OLD.tamano_id
       AND NEW.usar_promocion IS NOT DISTINCT FROM OLD.usar_promocion
       AND NEW.descuento_cupon IS NOT DISTINCT FROM OLD.descuento_cupon
       AND NEW.precio_base IS NOT DISTINCT FROM OLD.precio_base
       AND NEW.monto_final IS NOT DISTINCT FROM OLD.monto_final THEN
        RETURN NEW;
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
        - NEW.descuento_cupon;
    RETURN NEW;
END;
$$;
