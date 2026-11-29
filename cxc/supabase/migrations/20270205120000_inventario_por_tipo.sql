-- Inventario por TIPO (28-nov-2026, Vista general › «Dónde está tu plata» › Inventario).
-- Aditiva: una función de SOLO LECTURA, no toca ninguna tabla.
--
-- Misma base que inventario_valorizado_v1 (existencia > 0; sin costo = 0) y que
-- inventario_antiguedad_v1 (p_cortes = {"empresa_key": "inicio ISO de su última
-- corrida buena"}: lo que no vino en esa corrida no suma).
--
-- El TIPO lo decide el código (`tipoDe`, src/lib/vista-general/vendido-por-tipo.ts),
-- con el MISMO diccionario que «Vendido por tipo». Aquí solo se devuelven los
-- valores de Switch de donde sale:
--   · Con ficha (`ficha_at`, hoy solo Active Shoes): rubro y subrubro de la ficha.
--   · Sin ficha: rubro y subrubro del ÚLTIMO renglón de factura de ese código
--     (switch_factura_lineas, índice empresa_key+codigo+fecha). Lo que nunca se
--     vendió llega sin rubro y cae en «Otros».
--   · Multifashion: la marca de Switch (`switch_articulo_marca`, marca + departamento),
--     en `s`, como la lee «Vendido por tipo».
--   · `d` = la descripción, solo para Joystep sin subrubro (el diccionario la lee).
-- Medido el 28-nov-2026: ~250 filas, 65 ms.
CREATE OR REPLACE FUNCTION inventario_por_tipo_v1(p_cortes jsonb DEFAULT '{}'::jsonb)
RETURNS TABLE (e text, r text, s text, d text, u numeric, c numeric, p numeric)
LANGUAGE sql
STABLE
AS $fn$
  WITH inv AS (
    SELECT i.*
    FROM switch_articulo_info i
    WHERE i.existencia > 0
      AND (p_cortes ->> i.empresa_key IS NULL OR i.synced_at >= (p_cortes ->> i.empresa_key)::timestamptz)
  ),
  x AS (
    SELECT inv.empresa_key AS e,
           CASE WHEN inv.ficha_at IS NOT NULL THEN inv.rubro ELSE l.rubro END AS r,
           CASE WHEN inv.empresa_key = 'american_classic' THEN m.marca_nombre
                WHEN inv.ficha_at IS NOT NULL THEN inv.subrubro ELSE l.subrubro END AS s,
           inv.descripcion, inv.existencia, inv.costo_api, inv.precio_etiqueta
    FROM inv
    LEFT JOIN LATERAL (
      SELECT f.rubro, f.subrubro
      FROM switch_factura_lineas f
      WHERE f.empresa_key = inv.empresa_key AND f.codigo = inv.codigo
        AND (f.rubro IS NOT NULL OR f.subrubro IS NOT NULL)
      ORDER BY f.fecha DESC
      LIMIT 1
    ) l ON inv.ficha_at IS NULL AND inv.empresa_key <> 'american_classic'
    LEFT JOIN switch_articulo_marca m
      ON inv.empresa_key = 'american_classic' AND m.empresa_key = inv.empresa_key AND m.articulo_id = inv.articulo_id
  )
  SELECT e, r, s,
         CASE WHEN e = 'joystep' AND COALESCE(TRIM(s), '') = '' THEN descripcion END AS d,
         SUM(existencia) AS u,
         SUM(existencia * COALESCE(NULLIF(costo_api, 0), 0)) AS c,
         SUM(existencia * COALESCE(precio_etiqueta, 0)) AS p
  FROM x
  GROUP BY 1, 2, 3, 4;
$fn$;

GRANT EXECUTE ON FUNCTION inventario_por_tipo_v1(jsonb) TO service_role;

NOTIFY pgrst, 'reload schema';
