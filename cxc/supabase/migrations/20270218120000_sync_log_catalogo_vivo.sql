-- Catálogo vivo (4-dic-2026): cada actualización al abrir un catálogo deja UNA
-- fila ya terminada en switch_sync_log con sync_type = 'catalogo_vivo' y sus
-- FASES en skip_details ([{campo:'fases', …ms}]), para medir en producción sin
-- adivinar. Solo agrega un valor al CHECK; no toca ninguna fila.
ALTER TABLE switch_sync_log DROP CONSTRAINT IF EXISTS switch_sync_log_sync_type_check;
ALTER TABLE switch_sync_log
  ADD CONSTRAINT switch_sync_log_sync_type_check
  CHECK (sync_type IN (
    'facturas', 'estadocuenta', 'costo', 'utilidad', 'recibos', 'proveedores',
    'articulos', 'articulo_marca', 'articulo_info', 'clientes', 'multifashion',
    'catalogo_reebok', 'catalogo_joybees', 'catalogo_tommy', 'catalogo_calvin',
    'egresos_varios', 'cuentas_contables', 'factura_lineas', 'ingresos_mercancia',
    'ventas_tipos', 'mayor', 'pedidos', 'catalogo_vivo'
  ));

NOTIFY pgrst, 'reload schema';
