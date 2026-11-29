-- Artículos VENDIDOS sin ficha (29-nov-2026, Daniel: opción b — rubro, subrubro y
-- marca de Switch de TODO lo vendido, también lo agotado, para que lo vendido y el
-- inventario usen el mismo dato). Aditiva: una función de SOLO LECTURA.
--
-- Devuelve UN arreglo (una sola fila) y no un SETOF: `db-max-rows` = 1000 corta en
-- silencio y Vistana tiene ~7.000. Solo los códigos que el catálogo YA tiene
-- (fila en switch_articulo_info, o sea que Switch los lista) y sin ficha: lo que
-- Switch ya no lista no se le puede pedir y no se pide. Lo vendido = cualquier
-- renglón de switch_articulo_diario desde oct-2022.
CREATE OR REPLACE FUNCTION articulos_vendidos_sin_ficha(p_empresa text)
RETURNS text[]
LANGUAGE sql
STABLE
AS $fn$
  SELECT COALESCE(array_agg(i.codigo), '{}')
  FROM switch_articulo_info i
  WHERE i.empresa_key = p_empresa
    AND i.ficha_at IS NULL
    AND EXISTS (
      SELECT 1 FROM switch_articulo_diario d
      WHERE d.empresa_key = i.empresa_key AND d.codigo = i.codigo AND d.fecha >= '2022-10-01'
    );
$fn$;

GRANT EXECUTE ON FUNCTION articulos_vendidos_sin_ficha(text) TO service_role;

NOTIFY pgrst, 'reload schema';
