-- Inventario por rubro / subrubro / marca (29-nov-2026, Vista general ›
-- «Dónde está tu plata» › Inventario). Aditiva: una función de SOLO LECTURA,
-- no toca ninguna tabla.
--
-- Misma base que inventario_valorizado_v1 (existencia > 0; sin costo = 0) y que
-- inventario_antiguedad_v1 (p_cortes = {"empresa_key": "inicio ISO de su última
-- corrida buena"}: lo que no vino en esa corrida no suma).
--
-- El valor sale TAL CUAL de Switch, sin traducir (Daniel, 29-nov-2026), y
-- SOLO de la ficha — nunca de la última factura:
--   · active_shoes → rubro de la ficha.
--   · american_classic (Multifashion) → marca (`switch_articulo_marca`).
--   · las otras 5 → subrubro de la ficha.
-- Sin ficha, `g` llega NULL y la pantalla dice «Sin rubro» / «Sin subrubro».
CREATE OR REPLACE FUNCTION inventario_por_tipo_v1(p_cortes jsonb DEFAULT '{}'::jsonb)
RETURNS TABLE (e text, g text, u numeric, c numeric, p numeric)
LANGUAGE sql
STABLE
AS $fn$
  SELECT i.empresa_key AS e,
         NULLIF(TRIM(CASE i.empresa_key
                       WHEN 'active_shoes' THEN i.rubro
                       WHEN 'american_classic' THEN m.marca_nombre
                       ELSE i.subrubro
                     END), '') AS g,
         SUM(i.existencia) AS u,
         SUM(i.existencia * COALESCE(NULLIF(i.costo_api, 0), 0)) AS c,
         SUM(i.existencia * COALESCE(i.precio_etiqueta, 0)) AS p
  FROM switch_articulo_info i
  LEFT JOIN switch_articulo_marca m
    ON i.empresa_key = 'american_classic' AND m.empresa_key = i.empresa_key AND m.articulo_id = i.articulo_id
  WHERE i.existencia > 0
    AND (p_cortes ->> i.empresa_key IS NULL OR i.synced_at >= (p_cortes ->> i.empresa_key)::timestamptz)
  GROUP BY 1, 2;
$fn$;

GRANT EXECUTE ON FUNCTION inventario_por_tipo_v1(jsonb) TO service_role;

NOTIFY pgrst, 'reload schema';
