-- EXISTENCIA FÍSICA en switch_articulo_info (29-nov-2026, Vista general ›
-- «Dónde está tu plata» › Inventario). Aditiva: tres columnas nuevas y las tres
-- funciones de solo lectura de la Vista general.
--
-- `existencia` sigue siendo la DISPONIBILIDAD (existencia − apartado en pedidos)
-- de /apiarticulos/lista: la leen catálogos, pedidos y Referencia, y NO cambia.
-- `existencia_fisica` y `costo_promedio` salen de Stock › Reporte de inventario
-- del panel (cron sync-articulo-info, `syncExistenciaFisica`), y valen solo si
-- son de la misma corrida que la fila: `existencia_at >= synced_at`. Si no, las
-- funciones vuelven a la disponibilidad y al costo del API.

ALTER TABLE switch_articulo_info
  ADD COLUMN IF NOT EXISTS existencia_fisica numeric,
  ADD COLUMN IF NOT EXISTS costo_promedio numeric,
  ADD COLUMN IF NOT EXISTS existencia_at timestamptz;

COMMENT ON COLUMN switch_articulo_info.existencia_fisica IS
  'Existencia física (Stock › Reporte de inventario del panel, saldoTotal). Vale si existencia_at >= synced_at. `existencia` es la disponibilidad.';
COMMENT ON COLUMN switch_articulo_info.costo_promedio IS
  'Costo promedio del mismo reporte. Vale si existencia_at >= synced_at.';

-- inventario_valorizado_v1 suma una columna (pd = disponible a la venta): hay que
-- dropearla para cambiar su RETURNS TABLE. Es una función, no toca datos.
DROP FUNCTION IF EXISTS inventario_valorizado_v1();

CREATE FUNCTION inventario_valorizado_v1()
RETURNS TABLE (
  e   text, art bigint, stk bigint, u numeric, c numeric, p numeric,
  sca bigint, scu numeric, neg numeric,
  m   timestamptz, -- sello de la última corrida (MAX; era MIN hasta el 29-nov-2026)
  pd  numeric  -- a precio de etiqueta, sobre la DISPONIBILIDAD (existencia − apartado)
)
LANGUAGE sql
STABLE
AS $fn$
  WITH x AS (
    SELECT i.*,
           CASE WHEN i.existencia_at >= i.synced_at THEN COALESCE(i.existencia_fisica, i.existencia) ELSE i.existencia END AS ex,
           CASE WHEN i.existencia_at >= i.synced_at AND i.costo_promedio <> 0 THEN i.costo_promedio ELSE NULLIF(i.costo_api, 0) END AS co
    FROM switch_articulo_info i
  )
  SELECT
    x.empresa_key,
    COUNT(*),
    COUNT(*) FILTER (WHERE x.ex > 0),
    COALESCE(SUM(x.ex) FILTER (WHERE x.ex > 0), 0),
    COALESCE(SUM(x.ex * x.co) FILTER (WHERE x.ex > 0 AND x.co IS NOT NULL), 0),
    COALESCE(SUM(x.ex * x.precio_etiqueta) FILTER (WHERE x.ex > 0 AND x.precio_etiqueta IS NOT NULL), 0),
    COUNT(*) FILTER (WHERE x.ex > 0 AND x.co IS NULL),
    COALESCE(SUM(x.ex) FILTER (WHERE x.ex > 0 AND x.co IS NULL), 0),
    COALESCE(SUM(x.ex) FILTER (WHERE x.ex < 0), 0),
    -- El sello es el de la ÚLTIMA corrida (MAX), no el más viejo: los artículos
    -- que Switch ya no lista conservan su sello viejo para siempre (UPSERT, nunca
    -- DELETE) y con MIN la empresa parecía parada — Vistana en el 9-sep y
    -- Fashion Wear en el 9-oct, con el cron corriendo bien cada noche.
    MAX(x.synced_at),
    -- Disponible = lo que no está apartado, nunca más que la existencia (los
    -- servicios del API, como S1, no son mercancía; y la disponibilidad es de la
    -- corrida del API, minutos antes que la existencia).
    COALESCE(SUM(LEAST(x.existencia, x.ex) * x.precio_etiqueta) FILTER (WHERE x.ex > 0 AND x.existencia > 0 AND x.precio_etiqueta IS NOT NULL), 0)
  FROM x
  GROUP BY x.empresa_key;
$fn$;

GRANT EXECUTE ON FUNCTION inventario_valorizado_v1() TO service_role;

CREATE OR REPLACE FUNCTION inventario_por_tipo_v1(p_cortes jsonb DEFAULT '{}'::jsonb)
RETURNS TABLE (e text, g text, u numeric, c numeric, p numeric)
LANGUAGE sql
STABLE
AS $fn$
  WITH x AS (
    SELECT i.*,
           CASE WHEN i.existencia_at >= i.synced_at THEN COALESCE(i.existencia_fisica, i.existencia) ELSE i.existencia END AS ex,
           CASE WHEN i.existencia_at >= i.synced_at AND i.costo_promedio <> 0 THEN i.costo_promedio ELSE NULLIF(i.costo_api, 0) END AS co
    FROM switch_articulo_info i
  )
  SELECT x.empresa_key AS e,
         NULLIF(TRIM(CASE x.empresa_key
                       WHEN 'active_shoes' THEN x.rubro
                       WHEN 'american_classic' THEN m.marca_nombre
                       ELSE x.subrubro
                     END), '') AS g,
         SUM(x.ex) AS u,
         SUM(x.ex * COALESCE(x.co, 0)) AS c,
         SUM(x.ex * COALESCE(x.precio_etiqueta, 0)) AS p
  FROM x
  LEFT JOIN switch_articulo_marca m
    ON x.empresa_key = 'american_classic' AND m.empresa_key = x.empresa_key AND m.articulo_id = x.articulo_id
  WHERE x.ex > 0
    AND (p_cortes ->> x.empresa_key IS NULL OR x.synced_at >= (p_cortes ->> x.empresa_key)::timestamptz)
  GROUP BY 1, 2;
$fn$;

CREATE OR REPLACE FUNCTION inventario_antiguedad_v1(p_desde date, p_cortes jsonb DEFAULT '{}'::jsonb)
RETURNS TABLE (e text, nuevo numeric, viejo numeric, sin_fecha numeric)
LANGUAGE sql
STABLE
AS $fn$
  WITH x AS (
    SELECT i.empresa_key, i.codigo, i.synced_at,
           CASE WHEN i.existencia_at >= i.synced_at THEN COALESCE(i.existencia_fisica, i.existencia) ELSE i.existencia END AS ex,
           COALESCE(CASE WHEN i.existencia_at >= i.synced_at AND i.costo_promedio <> 0 THEN i.costo_promedio ELSE NULLIF(i.costo_api, 0) END, 0) AS c
    FROM switch_articulo_info i
  ),
  s AS (
    SELECT * FROM x
    WHERE x.ex > 0
      AND (p_cortes ->> x.empresa_key IS NULL OR x.synced_at >= (p_cortes ->> x.empresa_key)::timestamptz)
  ),
  l AS (
    SELECT m.empresa_key, m.codigo_articulo AS codigo,
           COALESCE(SUM(m.cantidad) FILTER (WHERE m.fecha >= p_desde AND m.cantidad > 0), 0) AS q
    FROM switch_ingresos_mercancia m
    GROUP BY 1, 2
  )
  SELECT s.empresa_key,
         COALESCE(SUM(LEAST(s.ex, l.q) * s.c) FILTER (WHERE l.codigo IS NOT NULL), 0),
         COALESCE(SUM((s.ex - LEAST(s.ex, l.q)) * s.c) FILTER (WHERE l.codigo IS NOT NULL), 0),
         COALESCE(SUM(s.ex * s.c) FILTER (WHERE l.codigo IS NULL), 0)
  FROM s LEFT JOIN l ON l.empresa_key = s.empresa_key AND l.codigo = s.codigo
  GROUP BY s.empresa_key;
$fn$;

NOTIFY pgrst, 'reload schema';
