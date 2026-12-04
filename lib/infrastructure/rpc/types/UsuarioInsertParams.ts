export type UsuarioInsertParams = {
  p_id: string;
  p_nombre: string;
  p_nombre_usuario: string;
  p_telefono: string | null;
  p_rol: string;
  p_alcance_acceso: string;
  p_activo: boolean;
  p_sucursal_ids?: number[];
};
