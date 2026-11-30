-- ─────────────────────────────────────────────────────────────────────────────
-- 20270210120000_mk_impulsadoras_empieza_en.sql
--
-- Marketing › Impulsadoras: «Empieza en» (30-nov-2026, «sí» de Daniel).
-- La tarjeta mostraba siempre los últimos 4 meses y no había fecha de inicio:
-- Yeisbeth (Reebok) empezó en mayo de 2026 y solo se veían agosto a noviembre.
--
-- `empieza_en` = el mes en que empieza (SIEMPRE día 1). NULL = lo de antes
-- (los últimos 4 meses). ADITIVA: una columna nueva y nullable; el código
-- desplegado falla ABIERTO sin ella.
--
-- Idempotente: repetirla no cambia nada.
-- ─────────────────────────────────────────────────────────────────────────────

ALTER TABLE mk_impulsadoras ADD COLUMN IF NOT EXISTS empieza_en date NULL;

DO $mig$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'mk_impulsadoras_empieza_en_dia_1'
  ) THEN
    ALTER TABLE mk_impulsadoras
      ADD CONSTRAINT mk_impulsadoras_empieza_en_dia_1
      CHECK (empieza_en IS NULL OR EXTRACT(DAY FROM empieza_en) = 1);
  END IF;
END
$mig$;

COMMENT ON COLUMN mk_impulsadoras.empieza_en IS
  'Mes en que empieza la impulsadora (día 1). La tarjeta muestra desde aquí hasta el mes en curso. NULL = los últimos 4 meses.';

-- ── El dato de Yeisbeth (Reebok), aprobado por Daniel el 30-nov-2026 ─────────
-- Empieza en mayo de 2026.
UPDATE mk_impulsadoras
   SET empieza_en = DATE '2026-05-01'
 WHERE id = '7cf89e59-605d-4f56-b229-8277819ce5c5'
   AND empieza_en IS DISTINCT FROM DATE '2026-05-01';

-- Su sueldo de $900 al mes ya se puso a mano el 30-nov-2026 con un UPDATE
-- directo; queda escrito aquí para que el repo sea la historia. Repetirlo no
-- hace nada.
UPDATE mk_impulsadoras
   SET monto_mensual = 900
 WHERE id = '7cf89e59-605d-4f56-b229-8277819ce5c5'
   AND monto_mensual IS DISTINCT FROM 900;

-- Su pago de MAYO 2026 se corrigió de $800 a $900 (Daniel, 30-nov-2026), con
-- un UPDATE directo ya aplicado ese día. Queda escrito aquí como registro:
-- desde entonces tiene 7 pagos, de mayo a noviembre, todos de $900.
-- Repetirlo no hace nada.
UPDATE mk_facturas
   SET subtotal = 900, total = 900
 WHERE id = 'e626b1d2-f3d2-4136-9091-825d459c6748'
   AND impulsadora_id = '7cf89e59-605d-4f56-b229-8277819ce5c5'
   AND (subtotal IS DISTINCT FROM 900 OR total IS DISTINCT FROM 900);
