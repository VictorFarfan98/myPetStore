# Database, security, storage, and operations

This document covers database initialization, Supabase security, operational roles, notifications, and storage.

The SQL files and migrations are authoritative. See the [RPC reference](rpc.md) for application-facing RPC conventions and details.

## Clasificaciones y servicios adicionales

`tamanos.especie` separa las clasificaciones por especie: los perros usan tamaños y los gatos usan `Pelo corto` o `Pelo largo`. El nombre `tamano_id` se conserva temporalmente en los RPC existentes para mantener compatibilidad.

Los servicios adicionales reutilizan `servicios` con `es_adicional = TRUE`. Incluyen los tipos de shampoo, Rapado y Desenredo de nudos; nunca pueden usarse como servicio principal. Su precio fijo se configura directamente en `servicios.precio`; `precios_servicios` queda para los servicios principales. Las selecciones de una hoja se guardan en `registros_servicio_adicionales` con precio y duración históricos.

El precio promocional de los servicios principales se configura opcionalmente en cada fila de `precios_servicios` con `precio_promocional`. El gerente decide en la hoja de servicio si lo aplica mediante `usar_promocion`; las hojas existentes conservan su precio histórico.

## Database setup

Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

Each feature loads its own server-side data through dedicated Supabase RPC calls. Dashboard, Agenda and Hojas no longer share a monolithic data loader.

Hojas usa `citas_obtener_agenda` y `registros_servicio_listar_por_rango` para limitar la vista por fecha y sucursal; el historial conserva la paginación de `registros_servicio_listar`.
Hojas and Agenda use the branch access configured in Equipo, including when a groomer covers another branch.
Flea treatment applications are stored in `aplicaciones_antipulgas`. Each entry records the pet, source sheet, branch, staff member, product, application timestamp, next date, and price in GTQ. The table uses RLS and staff access is through the RPCs. Service sheets use branch access, while the pet history follows the existing active-pet and active-customer visibility rules and omits prices.

Registering a treatment updates the sheet and audit log in the same transaction. The sheet stores the derived `monto_antipulgas` subtotal and includes it in `monto_final`. Existing grooming coupons and promotions use the grooming subtotal. Registration and checkout serialize on the sheet, and registration stops after payment has been recorded, including an active zero-value payment. Soft-deleting the sheet preserves the pet's application history.
Paquetes usa `paquetes_listar` con paginación; cada paquete incluye solo las cinco asignaciones más recientes y el total de asignaciones.

Las búsquedas de clientes y mascotas usan índices `pg_trgm` parciales sobre registros activos para mantener el rendimiento de `ILIKE` cuando crezca el volumen.

## Roles operativos

The role migration `supabase/migrations/20261204000000_align_operational_role_permissions.sql` gives `groomer`, `driver`, and `encargado` the same access to the dashboard, appointments, customers, pets, service sheets, email history, and payment validation. Equipo can grant these roles access to assigned branches or all branches. The migration preserves existing branch assignments.

La migración `supabase/migrations/20260901000000_fix_user_profile_creation_permissions.sql` corrige la validación del UUID de Auth al crear perfiles desde Equipo sin exponer permisos sobre `auth.users`.

La migración `supabase/migrations/20260903000000_fix_branch_deactivation_audit_permissions.sql` permite que la desactivación de una sucursal registre correctamente la cancelación automática de citas futuras.

La migración `supabase/migrations/20260912000000_fix_worker_rpc_security.sql` mantiene privados los helpers internos de citas y permite que las RPC públicas de citas los invoquen con sus validaciones de rol y sucursal.

La migración `supabase/migrations/20260912000100_fix_service_record_rpc_security.sql` permite que las RPC transaccionales de Hojas ejecuten sus escrituras protegidas conservando las validaciones explícitas de usuario, sucursal, rol, pagos y cupones.

La migración `supabase/migrations/20260912000200_allow_cancelled_appointments_with_service_records.sql` permite cancelar o marcar como no asistida una cita sin eliminar ni modificar su registro de servicio asociado.

La migración `supabase/migrations/20260914000002_fix_hojas_range_worker_access.sql` corrige el acceso de groomers a registros asignados fuera de su sucursal principal.

La migración `supabase/migrations/20260914000003_fix_groomer_user_links.sql` evita vínculos duplicados y desvincula automáticamente el groomista cuando un usuario deja de tener el rol `groomer`.

La migración `supabase/migrations/20260915000000_cleanup_legacy_sql_warnings.sql` elimina variables PL/pgSQL no utilizadas sin cambiar los contratos de las RPC.

Reports remain available to `administrador`, `propietario`, and `encargado`. Operational roles can record and validate payments on in-progress service sheets in accessible branches. Only `administrador` and `propietario` can replace payments on completed sheets.

Para incorporar una persona: crea primero su usuario en Supabase Auth, copia el UUID y usa Equipo para crear el perfil, asignar la sucursal y, para un groomer, vincular el registro de groomista existente.

## Notificaciones de servicio completado

La migración `supabase/migrations/20260831000200_add_email_notifications.sql` crea el historial idempotente de correos y sus RPC protegidas. La ruta `/correos` permite consultar por rango de fechas o cliente y reintentar envíos fallidos respetando el acceso a sucursales.

Para habilitar Gmail en Vercel configura `EMAIL_PROVIDER=gmail`, `EMAIL_FROM_NAME`, `GMAIL_USER` y `GMAIL_APP_PASSWORD`. Si faltan variables, los servicios siguen operando y la notificación queda marcada como fallida con un motivo seguro.

Configuración manual de Gmail:

1. Crea una cuenta dedicada para el Pet Shop y no uses una cuenta personal.
2. En la cuenta dedicada, activa la verificación en dos pasos desde Seguridad de Google.
3. En Seguridad, abre `Contraseñas de aplicaciones`, crea una aplicación llamada `MyPetStore` y copia la contraseña generada de 16 caracteres.
4. Guarda esa contraseña en Vercel como `GMAIL_APP_PASSWORD`, junto con `GMAIL_USER`, `EMAIL_FROM_NAME` y `EMAIL_PROVIDER=gmail`; redepliega sin publicar la contraseña en el repositorio.


## Initialization

Advertencia: setup.sql es destructivo. Cada ejecución elimina y recrea únicamente los objetos relacionales propios de esta aplicación. Debe usarse para inicialización y reinicios controlados, no como migración sobre una base con datos que deban conservarse.

## SQL files

Archivo

Responsabilidad

setup.sql

Tipos, tablas, restricciones, índices, triggers estructurales, auditoría de DELETE físico y datos iniciales.

rpc.sql

Helpers privados, políticas RLS, permisos directos y todas las funciones RPC públicas.

supabase_storage.sql

Crea o actualiza de forma idempotente el bucket privado petstore y sus políticas para fotos de servicio. No elimina archivos existentes.

## Initialization order

Ejecutar setup.sql.

Ejecutar rpc.sql.

Ejecutar supabase_storage.sql una vez o cuando se quiera reafirmar la configuración del bucket.

For an existing database, also apply pending migrations from `supabase/migrations/` after initialization.

`desasignar_peluquero_desactivado()` runs as its trusted owner because it writes audit rows while removing future appointments from a deactivated groomer. Its function body schema-qualifies application objects and uses an empty `search_path`.

Service-record totals are recalculated when pricing inputs change. Payment, signature, and other unrelated updates preserve the recorded price, even if the current catalog price has changed.

setup.sql no elimina el bucket petstore ni los objetos almacenados. rpc.sql puede volver a ejecutarse sin borrar tablas ni datos: recrea sus propias políticas, permisos, helpers y funciones.

## User initialization

Las credenciales se crean manualmente en Supabase Auth. Después debe crearse el perfil correspondiente en public.usuarios usando exactamente el UUID de auth.users.id.

Para el arranque inicial, crea manualmente al menos:

un usuario activo con rol administrador;

un usuario activo con rol propietario.

Un trigger impide desactivar, degradar o eliminar físicamente al último usuario activo de cada uno de esos roles.

### Staff password resets

Run the script locally with Node.js 22. The project reference is the part before `.supabase.co` in the standard `NEXT_PUBLIC_SUPABASE_URL`. Load that project's `sb_secret_…` key into a private terminal session as `SUPABASE_SECRET_KEY`. The script resets passwords without sending recovery emails for the listed Auth UIDs that have an active app profile. Victor's UID is excluded.

```bash
read -rs SUPABASE_SECRET_KEY
export SUPABASE_SECRET_KEY
node supabase/reset-staff-passwords.mjs PROJECT_REF
```

Paste the key when `read` is waiting. The script skips UIDs with inactive or missing app profiles and verifies the Auth alias for each eligible account. After reviewing the preview, rerun with `--apply`, then clear the key from the terminal environment.

```bash
node supabase/reset-staff-passwords.mjs PROJECT_REF --apply
unset SUPABASE_SECRET_KEY
```

The local demo script contains a fixed shared password. Keep the script out of Git and rotate the staff passwords after the demo. The results file records confirmed updates. For accounts marked `unconfirmed` or missing from the results after an interruption, verify their access before sharing the credential.

## Architecture

La aplicación usa un enfoque RPC-first:

Next.js valida la sesión Supabase del usuario.

Next.js crea un cliente Supabase de servidor asociado al JWT del usuario.

Next.js llama supabase.rpc(...).

La función se ejecuta normalmente como SECURITY INVOKER y obtiene la identidad con auth.uid().

La función vuelve a validar usuario activo, rol y acceso por sucursal.

RLS limita las filas accesibles.

Constraints y triggers preservan la integridad aun si una función tiene un error.

Las funciones complejas de historial usan SECURITY DEFINER únicamente cuando necesitan leer relaciones históricas que exceden la visibilidad fila por fila. Estas funciones validan el usuario explícitamente, fijan search_path = '' y no exponen helpers internos como API pública.

## Direct table access

authenticated tiene acceso directo a tablas bajo RLS. La aplicación puede usar `.from(...)` cuando resulte conveniente, pero las RPC son la interfaz principal.

El acceso directo puede omitir:

validaciones transaccionales de flujos complejos;

auditoría generada por RPC;

canje atómico de cupones;

reemplazo atómico de pagos;

Cuando una hoja en progreso ya tiene firma de entrega y el total de pagos coincide con el monto final, `pagos_reemplazar_lista` la marca como completada dentro de la misma transacción.

sincronización entre citas, mascotas y registros de servicio.

Por eso, las escrituras funcionales de la aplicación deben preferir RPC. El DELETE físico directo está restringido a administrador y propietario; las RPC <tabla>_eliminar realizan soft delete. Aun con permiso RLS, una eliminación física puede ser rechazada por foreign keys ON DELETE RESTRICT cuando exista historial relacionado.

## RLS summary

| Área | Encargado | Groomer | Driver | Administrador/propietario |
| --- | --- | --- | --- | --- |
| `usuarios` | Solo su propia fila activa | Solo su propia fila activa | Solo su propia fila activa | Acceso global |
| `usuarios_sucursales` | Solo sus asignaciones activas | Solo su asignación activa | Solo su asignación activa | Acceso global |
| `clientes`, `mascotas` | Lectura y cambios globales según reglas de activos | Lectura y cambios globales según reglas de activos | Lectura y cambios globales según reglas de activos | Acceso global, incluidos inactivos |
| Catálogos | Lectura de registros activos | Lectura de registros activos | Lectura de registros activos | Administración completa |
| Citas | Lectura de sucursales asignadas; escritura en sucursales asignadas | Solo citas accesibles, incluida la asignación de trabajo en otra sucursal | Lectura de citas de la sucursal asignada | Acceso global |
| Hojas de servicio | Acceso a registros de sucursales asignadas | Solo Hojas accesibles y asignadas | Registros de la sucursal asignada | Acceso global |
| Pagos | Reemplazo manual en registros accesibles; completados solo si es administrador/propietario | Sin reemplazo manual; puede usar el pago automático Q0 válido | Sin reemplazo manual; puede usar el pago automático Q0 válido | Administración completa |
| Recordatorios | Según sucursales asignadas | Según la Hoja/cita accesible | Según la sucursal asignada | Acceso global |
| Cupones | Lectura | Lectura | Lectura | Administración completa |
| Paquetes | Sin acceso | Sin acceso | Sin acceso | Administración completa |
| Configuración | Lectura | Lectura | Lectura | Actualización |
| Auditorías | Solo sucursales asignadas; no auditorías globales | Solo sucursales asignadas; no auditorías globales | Solo sucursales asignadas; no auditorías globales | Todas las auditorías |
| DELETE físico | No | No | No | Sí, bajo RLS; las RPC de eliminación hacen soft delete |

## Storage

El bucket petstore es privado y limita las fotos a JPG, PNG o WebP de máximo 10 MB. Solo permite rutas de servicio asociadas a citas accesibles para el usuario. Los prefijos sugeridos son:

pets/
signatures/
services/

`supabase_storage.sql` permite subir y leer fotos bajo `services/` solo cuando el usuario puede acceder a la cita, incluido un groomer con trabajo asignado en otra sucursal. La política también valida el momento, el formato de la ruta y el tipo/tamaño configurado en el bucket. El navegador carga cada foto directamente con la sesión del usuario; el Server Action valida y registra las rutas.

Las fotos de servicio se guardan bajo `services/{cita_id}/{ingreso|egreso}/`. PostgreSQL conserva cada ruta en `registros_servicio_fotos`; el índice `(registro_servicio_id, momento, id)` optimiza las consultas por hoja y por momento. La aplicación no limita la cantidad de fotos, pero valida un máximo de 10 MB por archivo.

Las fotos de ingreso y egreso son opcionales por defecto. Un administrador o propietario puede hacerlas obligatorias desde la configuración del sistema. La cantidad de fotos no está limitada.

La migración elimina de `registros_servicio` las columnas legacy `foto_antes_url`, `foto_antes_subida_en`, `foto_despues_url` y `foto_despues_subida_en`. La tabla hija es la única fuente de fotos.

Las carpetas son prefijos lógicos y aparecen cuando se sube el primer objeto. La aplicación sube con la sesión del navegador y genera las URLs firmadas desde el backend.
