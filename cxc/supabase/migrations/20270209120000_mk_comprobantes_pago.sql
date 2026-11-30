-- ─────────────────────────────────────────────────────────────────────────────
-- 20270209120000_mk_comprobantes_pago.sql
--
-- Marketing › Impulsadoras: el «Comprobante de pago» de cada pago (30-nov-2026,
-- «sí» de Daniel). Lo emite la empresa que paga (la de la marca de la
-- impulsadora: Tommy → Fashion Wear, Calvin → Vistana) y lleva un N.º
-- correlativo POR EMPRESA: CP-0001, CP-0002…
--
-- 🔴 El número no se repite nunca y no cambia una vez dado:
--   · UNIQUE (empresa_codigo, numero) y UNIQUE (factura_id).
--   · SIN llave foránea a mk_facturas a propósito: `anulados-caducos` borra de
--     verdad las facturas anuladas viejas; si la fila del número se fuera con
--     ellas, el «último número + 1» podría volver a dar uno ya usado.
--   · Lo asigna UNA función (`mk_asignar_comprobante_pago`), con un candado
--     por empresa, y si la factura ya tiene número devuelve el mismo.
--
-- Un pago de impulsadora = UNA fila de mk_facturas (una impulsadora es de UNA
-- marca, `exigirUnaMarca`), así que el número va por factura.
--
-- ADITIVA: una tabla y una función nuevas; no cambia ninguna fila existente.
-- El código desplegado falla ABIERTO mientras no corra (el comprobante sale
-- sin número y nada se rompe).
-- ─────────────────────────────────────────────────────────────────────────────

-- ── 1. Tabla ────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS mk_comprobantes_pago (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  factura_id     uuid NOT NULL UNIQUE,
  empresa_codigo text NOT NULL,
  numero         integer NOT NULL CHECK (numero > 0),
  created_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT mk_comprobantes_pago_empresa_numero_key UNIQUE (empresa_codigo, numero)
);

COMMENT ON TABLE mk_comprobantes_pago IS
  'N.º del Comprobante de pago de cada pago de impulsadora (CP-0001…), correlativo por empresa. Sin FK a mk_facturas a propósito: el número nunca se reutiliza.';

ALTER TABLE mk_comprobantes_pago ENABLE ROW LEVEL SECURITY;

DO $mig$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename  = 'mk_comprobantes_pago'
      AND policyname = 'mk_comprobantes_pago_service_role'
  ) THEN
    CREATE POLICY mk_comprobantes_pago_service_role
      ON mk_comprobantes_pago
      FOR ALL TO service_role
      USING (true) WITH CHECK (true);
  END IF;
END
$mig$;

-- ── 2. La función que da el número (una sola puerta) ───────────────────────
CREATE OR REPLACE FUNCTION mk_asignar_comprobante_pago(p_factura_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_empresa text;
  v_numero  integer;
BEGIN
  SELECT numero INTO v_numero FROM mk_comprobantes_pago WHERE factura_id = p_factura_id;
  IF FOUND THEN RETURN v_numero; END IF;

  -- Solo los pagos de impulsadora llevan comprobante de pago.
  SELECT COALESCE(fm.empresa_pagadora_codigo, m.empresa_codigo)
    INTO v_empresa
    FROM mk_facturas f
    JOIN mk_factura_marcas fm ON fm.factura_id = f.id
    JOIN mk_marcas m ON m.id = fm.marca_id
   WHERE f.id = p_factura_id
     AND f.impulsadora_id IS NOT NULL
   ORDER BY fm.id
   LIMIT 1;
  IF v_empresa IS NULL THEN RETURN NULL; END IF;

  -- Dos pagos a la vez de la misma empresa no pueden sacar el mismo número.
  PERFORM pg_advisory_xact_lock(hashtext('mk_comprobantes_pago:' || v_empresa));

  SELECT COALESCE(MAX(numero), 0) + 1 INTO v_numero
    FROM mk_comprobantes_pago WHERE empresa_codigo = v_empresa;

  INSERT INTO mk_comprobantes_pago (factura_id, empresa_codigo, numero)
  VALUES (p_factura_id, v_empresa, v_numero)
  ON CONFLICT (factura_id) DO NOTHING;

  SELECT numero INTO v_numero FROM mk_comprobantes_pago WHERE factura_id = p_factura_id;
  RETURN v_numero;
END
$fn$;

REVOKE ALL ON FUNCTION mk_asignar_comprobante_pago(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION mk_asignar_comprobante_pago(uuid) TO service_role;

-- ── 3. Los pagos que ya existen: número en orden de fecha, por empresa ─────
-- Fecha = inicio del período pagado (los viejos, su mes); empate por cuándo se
-- registró. Incluye los anulados (hoy 0): un número dado no se reutiliza.
INSERT INTO mk_comprobantes_pago (factura_id, empresa_codigo, numero)
SELECT factura_id, empresa_codigo,
       ROW_NUMBER() OVER (PARTITION BY empresa_codigo ORDER BY fecha, created_at, factura_id)
  FROM (
    SELECT DISTINCT ON (f.id)
           f.id AS factura_id,
           COALESCE(fm.empresa_pagadora_codigo, m.empresa_codigo) AS empresa_codigo,
           COALESCE(f.periodo_desde, f.impulsadora_mes) AS fecha,
           f.created_at
      FROM mk_facturas f
      JOIN mk_factura_marcas fm ON fm.factura_id = f.id
      JOIN mk_marcas m ON m.id = fm.marca_id
     WHERE f.impulsadora_id IS NOT NULL
     ORDER BY f.id, fm.id
  ) pagos
 WHERE empresa_codigo IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM mk_comprobantes_pago)
ON CONFLICT (factura_id) DO NOTHING;
