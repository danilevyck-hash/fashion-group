-- ─────────────────────────────────────────────────────────────────────────────
-- 20270216120000_reportes_problema.sql
--
-- «Reportar un problema» (3-dic-2026, Daniel aprobó el mockup: «a»). Desde el
-- encabezado (computadora) o el menú de la cuenta (celular) cualquier persona
-- con sesión manda una captura de la pantalla + «¿Qué pasa?». Llega al Telegram
-- privado de Daniel y queda guardado aquí.
--
--   usuario / rol      salen de la SESIÓN en el servidor, nunca del navegador.
--   modulo / ruta      dónde estaba (la ruta es la de la pantalla, con su query).
--   foto_path          la captura en el bucket PRIVADO `reportes-problema`
--                      (NULL = se mandó sin foto).
--   telegram_enviado   si Telegram lo aceptó (false = quedó guardado igual).
--
-- ADITIVA: una tabla y un bucket nuevos; ni una fila existente cambia.
-- RLS prendida y solo service_role: la única puerta es /api/reportar-problema.
-- El código queda APAGADO (`REPORTAR_PROBLEMA_2026_12`) hasta aplicar esto.
-- ─────────────────────────────────────────────────────────────────────────────

-- ── 1. Tabla ────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS reportes_problema (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  creado_en        timestamptz NOT NULL DEFAULT now(),
  usuario_id       text,
  usuario          text NOT NULL,
  rol              text NOT NULL,
  modulo           text NOT NULL,
  ruta             text NOT NULL,
  texto            text NOT NULL CHECK (char_length(texto) BETWEEN 1 AND 1000),
  user_agent       text,
  pantalla         text,
  foto_path        text,
  telegram_enviado boolean NOT NULL DEFAULT false,
  deleted          boolean NOT NULL DEFAULT false
);

COMMENT ON TABLE reportes_problema IS
  'Reportar un problema: captura + texto que manda cualquier usuario con sesión. Quién sale de la sesión. Soft delete con deleted.';

-- El tope de frecuencia cuenta los reportes de UN usuario en los últimos minutos.
CREATE INDEX IF NOT EXISTS reportes_problema_usuario_creado_idx
  ON reportes_problema (usuario, creado_en DESC);

ALTER TABLE reportes_problema ENABLE ROW LEVEL SECURITY;

DO $mig$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename  = 'reportes_problema'
      AND policyname = 'reportes_problema_service_role'
  ) THEN
    CREATE POLICY reportes_problema_service_role
      ON reportes_problema
      FOR ALL TO service_role
      USING (true) WITH CHECK (true);
  END IF;
END
$mig$;

-- ── 2. Bucket PRIVADO de las capturas (JPEG, máx. 2 MB) ─────────────────────
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('reportes-problema', 'reportes-problema', false, 2097152, ARRAY['image/jpeg'])
ON CONFLICT (id) DO NOTHING;

NOTIFY pgrst, 'reload schema';
