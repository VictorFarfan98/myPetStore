BEGIN;

INSERT INTO public.sucursales (
    id, nombre, direccion, telefono, activo, creado_en, actualizado_en
)
VALUES
    (1, 'Zona 15', 'Centro comercial Punto 15', '+50212345678', TRUE, '2026-08-25 18:08:00.269434+00', '2026-08-25 18:08:00.269434+00'),
    (3, 'Zona 11', 'Centro Comercial San Jorge', '+50212345679', TRUE, '2026-08-25 18:08:25.335791+00', '2026-08-25 18:08:25.335791+00'),
    (4, 'CAES', 'Carretera a El Salvador', '+50223456789', TRUE, '2026-08-25 18:08:42.873001+00', '2026-08-25 18:08:42.873001+00'),
    (5, 'San Cristobal', 'San Cristobal', '+50222334455', FALSE, '2026-08-25 18:09:52.238057+00', '2026-09-03 22:06:03.633749+00')
ON CONFLICT (id) DO UPDATE SET
    nombre = EXCLUDED.nombre,
    direccion = EXCLUDED.direccion,
    telefono = EXCLUDED.telefono,
    activo = EXCLUDED.activo,
    creado_en = EXCLUDED.creado_en,
    actualizado_en = EXCLUDED.actualizado_en;

INSERT INTO public.tamanos (
    id, especie, nombre, activo, creado_en, actualizado_en
)
VALUES
    (1, 'perro', 'Pequeño', TRUE, '2026-08-25 16:20:08.776649+00', '2026-08-25 16:20:08.776649+00'),
    (2, 'perro', 'Mediano', TRUE, '2026-08-25 16:20:08.776649+00', '2026-08-25 16:20:08.776649+00'),
    (3, 'perro', 'Grande', TRUE, '2026-08-25 16:20:08.776649+00', '2026-08-25 16:20:08.776649+00'),
    (4, 'perro', 'Gigante', TRUE, '2026-08-25 16:20:08.776649+00', '2026-08-25 16:20:08.776649+00'),
    (5, 'gato', 'Pelo corto', TRUE, '2026-08-25 16:20:08.776649+00', '2026-08-25 16:20:08.776649+00'),
    (6, 'gato', 'Pelo largo', TRUE, '2026-08-25 16:20:08.776649+00', '2026-08-25 16:20:08.776649+00')
ON CONFLICT (id) DO UPDATE SET
    especie = EXCLUDED.especie,
    nombre = EXCLUDED.nombre,
    activo = EXCLUDED.activo,
    creado_en = EXCLUDED.creado_en,
    actualizado_en = EXCLUDED.actualizado_en;

INSERT INTO public.servicios (
    id, nombre, intervalo_recordatorio_dias, es_adicional, precio,
    activo, creado_en, actualizado_en, duracion_minutos
)
VALUES
    (4, 'Shampoo estándar', NULL, TRUE, 0.00, TRUE, '2026-08-25 16:20:08.776649+00', '2026-08-25 16:21:57.161621+00', NULL),
    (5, 'Shampoo antipulgas', NULL, TRUE, 35.00, TRUE, '2026-08-25 16:20:08.776649+00', '2026-08-25 16:22:43.462966+00', NULL),
    (6, 'Shampoo medicado', NULL, TRUE, 45.00, TRUE, '2026-08-25 16:20:08.776649+00', '2026-08-25 16:23:06.028698+00', NULL),
    (7, 'Rapado', NULL, TRUE, 45.00, TRUE, '2026-08-25 16:20:08.776649+00', '2026-08-25 16:25:23.396843+00', NULL),
    (8, 'Desenredo de nudos', NULL, TRUE, 45.00, TRUE, '2026-08-25 16:20:08.776649+00', '2026-08-25 16:25:29.611224+00', NULL),
    (1, 'Baño', NULL, FALSE, NULL, TRUE, '2026-08-25 16:20:08.776649+00', '2026-08-25 21:03:23.528294+00', 60),
    (3, 'Grooming', NULL, FALSE, NULL, TRUE, '2026-08-25 16:20:08.776649+00', '2026-08-25 21:03:23.528294+00', 60),
    (2, 'Corte de uñas', NULL, FALSE, NULL, TRUE, '2026-08-25 16:20:08.776649+00', '2026-08-25 21:04:42.994442+00', 30)
ON CONFLICT (id) DO UPDATE SET
    nombre = EXCLUDED.nombre,
    intervalo_recordatorio_dias = EXCLUDED.intervalo_recordatorio_dias,
    es_adicional = EXCLUDED.es_adicional,
    precio = EXCLUDED.precio,
    activo = EXCLUDED.activo,
    creado_en = EXCLUDED.creado_en,
    actualizado_en = EXCLUDED.actualizado_en,
    duracion_minutos = EXCLUDED.duracion_minutos;

INSERT INTO public.precios_servicios (
    servicio_id, especie, tamano_id, precio, precio_promocional,
    duracion_minutos, activo, creado_en, actualizado_en
)
VALUES
    (3, 'perro', 1, 139.00, 99.00, 60, TRUE, '2026-08-25 16:27:38.587741+00', '2026-08-25 16:27:38.587741+00'),
    (3, 'perro', 2, 165.00, 99.00, 60, TRUE, '2026-08-25 16:28:12.491243+00', '2026-08-25 16:28:12.491243+00'),
    (1, 'perro', 4, 250.00, 99.00, 60, FALSE, '2026-08-25 16:29:07.328139+00', '2026-08-25 16:30:01.351196+00'),
    (3, 'perro', 3, 199.00, 99.00, 60, TRUE, '2026-08-25 16:30:25.451624+00', '2026-08-25 16:30:25.451624+00'),
    (3, 'perro', 4, 250.00, 99.00, 60, TRUE, '2026-08-25 16:30:36.04372+00', '2026-08-25 16:30:36.04372+00'),
    (3, 'gato', 5, 150.00, 99.00, 60, TRUE, '2026-08-25 16:31:04.999323+00', '2026-08-25 16:31:04.999323+00'),
    (3, 'gato', 6, 165.00, 99.00, 60, TRUE, '2026-08-25 16:31:20.150583+00', '2026-08-25 16:31:20.150583+00'),
    (1, 'perro', 1, 110.00, NULL, 60, TRUE, '2026-08-25 16:31:39.494941+00', '2026-08-25 16:31:39.494941+00'),
    (1, 'perro', 2, 125.00, NULL, 60, TRUE, '2026-08-25 16:32:12.409962+00', '2026-08-25 16:32:12.409962+00'),
    (1, 'perro', 3, 165.00, NULL, 60, TRUE, '2026-08-25 16:28:32.18247+00', '2026-08-25 16:32:48.527776+00')
ON CONFLICT (servicio_id, especie, tamano_id) DO UPDATE SET
    precio = EXCLUDED.precio,
    precio_promocional = EXCLUDED.precio_promocional,
    duracion_minutos = EXCLUDED.duracion_minutos,
    activo = EXCLUDED.activo,
    creado_en = EXCLUDED.creado_en,
    actualizado_en = EXCLUDED.actualizado_en;

-- Auth users and their public profiles are managed separately.
INSERT INTO public.peluqueros (
    id, nombre, telefono, color_calendario, activo, creado_en, actualizado_en, usuario_id
)
VALUES
    (2, 'Juan', NULL, '#5980f8', TRUE, '2026-08-25 18:23:40.186632+00', '2026-09-01 07:56:45.019315+00', CASE WHEN EXISTS (SELECT 1 FROM public.usuarios WHERE id = 'b77c305a-53f6-46cd-a908-77b523753bee') THEN 'b77c305a-53f6-46cd-a908-77b523753bee'::UUID END),
    (1, 'Luis', NULL, '#00ff1e', TRUE, '2026-08-25 18:23:32.087495+00', '2026-09-01 08:18:46.973891+00', CASE WHEN EXISTS (SELECT 1 FROM public.usuarios WHERE id = '5195d916-132e-4696-807d-4718ec392f71') THEN '5195d916-132e-4696-807d-4718ec392f71'::UUID END),
    (4, 'Marleni', NULL, '#7300ff', TRUE, '2026-08-25 18:24:20.399385+00', '2026-09-01 08:19:58.810962+00', CASE WHEN EXISTS (SELECT 1 FROM public.usuarios WHERE id = '2555fdd9-b5f0-4133-ba24-0e92ab1eda80') THEN '2555fdd9-b5f0-4133-ba24-0e92ab1eda80'::UUID END),
    (5, 'Sandra', NULL, '#ffff00', TRUE, '2026-08-25 18:24:27.732395+00', '2026-09-01 08:20:23.30192+00', CASE WHEN EXISTS (SELECT 1 FROM public.usuarios WHERE id = 'fa245ca0-c748-4849-845f-4c589dfe5393') THEN 'fa245ca0-c748-4849-845f-4c589dfe5393'::UUID END),
    (3, 'Roxana', NULL, '#dd66f4', TRUE, '2026-08-25 18:23:52.049099+00', '2026-09-01 08:20:44.269056+00', CASE WHEN EXISTS (SELECT 1 FROM public.usuarios WHERE id = '76f30505-da4f-4b5a-9279-5b976c38cdea') THEN '76f30505-da4f-4b5a-9279-5b976c38cdea'::UUID END)
ON CONFLICT (id) DO UPDATE SET
    nombre = EXCLUDED.nombre,
    telefono = EXCLUDED.telefono,
    color_calendario = EXCLUDED.color_calendario,
    activo = EXCLUDED.activo,
    creado_en = EXCLUDED.creado_en,
    actualizado_en = EXCLUDED.actualizado_en,
    usuario_id = EXCLUDED.usuario_id;

INSERT INTO public.metodos_pago (
    id, nombre, activo, creado_en, actualizado_en
)
VALUES
    (1, 'Efectivo', TRUE, '2026-08-25 16:20:08.776649+00', '2026-08-25 16:20:08.776649+00'),
    (2, 'Tarjeta', TRUE, '2026-08-25 16:20:08.776649+00', '2026-08-25 16:20:08.776649+00'),
    (3, 'Transferencia', TRUE, '2026-08-25 16:20:08.776649+00', '2026-08-25 16:20:08.776649+00'),
    (4, 'Cupón', TRUE, '2026-08-25 16:20:08.776649+00', '2026-08-25 16:20:08.776649+00')
ON CONFLICT (id) DO UPDATE SET
    nombre = EXCLUDED.nombre,
    activo = EXCLUDED.activo,
    creado_en = EXCLUDED.creado_en,
    actualizado_en = EXCLUDED.actualizado_en;

INSERT INTO public.configuracion_sistema (
    id, foto_antes_requerida, foto_despues_requerida,
    dias_anticipacion_recordatorio, metodo_pago_cupon_id,
    habilitar_calificaciones, creado_en, actualizado_en,
    servicios_requeridos_cupon, vigencia_cupon_automatico_dias,
    fidelidad_inicia_en, fidelidad_dias_para_completar, fidelidad_dias_inactividad
)
VALUES (
    1, FALSE, FALSE, 7, 4, TRUE,
    '2026-08-25 16:20:08.776649+00', '2026-08-31 21:04:29.49377+00',
    4, 30, '2026-08-26 10:04:46.475726+00', 123, 31
)
ON CONFLICT (id) DO UPDATE SET
    foto_antes_requerida = EXCLUDED.foto_antes_requerida,
    foto_despues_requerida = EXCLUDED.foto_despues_requerida,
    dias_anticipacion_recordatorio = EXCLUDED.dias_anticipacion_recordatorio,
    metodo_pago_cupon_id = EXCLUDED.metodo_pago_cupon_id,
    habilitar_calificaciones = EXCLUDED.habilitar_calificaciones,
    creado_en = EXCLUDED.creado_en,
    actualizado_en = EXCLUDED.actualizado_en,
    servicios_requeridos_cupon = EXCLUDED.servicios_requeridos_cupon,
    vigencia_cupon_automatico_dias = EXCLUDED.vigencia_cupon_automatico_dias,
    fidelidad_inicia_en = EXCLUDED.fidelidad_inicia_en,
    fidelidad_dias_para_completar = EXCLUDED.fidelidad_dias_para_completar,
    fidelidad_dias_inactividad = EXCLUDED.fidelidad_dias_inactividad;

SELECT setval(pg_get_serial_sequence('public.sucursales', 'id'), COALESCE((SELECT MAX(id) FROM public.sucursales), 1), TRUE);
SELECT setval(pg_get_serial_sequence('public.tamanos', 'id'), COALESCE((SELECT MAX(id) FROM public.tamanos), 1), TRUE);
SELECT setval(pg_get_serial_sequence('public.peluqueros', 'id'), COALESCE((SELECT MAX(id) FROM public.peluqueros), 1), TRUE);
SELECT setval(pg_get_serial_sequence('public.servicios', 'id'), COALESCE((SELECT MAX(id) FROM public.servicios), 1), TRUE);
SELECT setval(pg_get_serial_sequence('public.metodos_pago', 'id'), COALESCE((SELECT MAX(id) FROM public.metodos_pago), 1), TRUE);

COMMIT;
