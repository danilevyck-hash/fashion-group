-- Disponibilidad del catálogo en los huecos libres de pg_cron (4-dic-2026).
--
-- Daniel, 4-dic-2026: «sí», opción a. Al final de facturas y Pedidos ya se refresca
-- (DISPONIBILIDAD_CON_LAS_CORRIDAS_2026_12); esto suma los huecos que respetan
-- ≥15 min de todo cron de la misma empresa (SEPARACION_MINIMA_MIN), 8 a. m.–6 p. m.
-- de Panamá: Tommy 4 · Calvin 5 · Reebok 4 · Joybees 1 = 14 entradas (Daniel,
-- 4-dic-2026: Joybees una sola vez al día, 12:55 UTC = 7:55 a. m. de Panamá).
-- Cada corrida: solo el API, sin el panel; no le pregunta a Switch si el dato
-- tiene menos de 15 min; en «Pausar Switch» termina sin hacer nada.
--
-- Aplicada el 4-dic-2026 con el «sí» de Daniel (las rutas ya estaban en producción, #1003).
-- Revertir: select cron.unschedule(jobname) from cron.job where jobname like 'fg-catalogo-vivo-%';

select cron.schedule('fg-catalogo-vivo-tommy-1255', '55 12 * * *', $$select public.fg_cron_llamar('/api/cron/catalogo-vivo-tommy')$$);
select cron.schedule('fg-catalogo-vivo-tommy-1700', '0 17 * * *', $$select public.fg_cron_llamar('/api/cron/catalogo-vivo-tommy')$$);
select cron.schedule('fg-catalogo-vivo-tommy-2100', '0 21 * * *', $$select public.fg_cron_llamar('/api/cron/catalogo-vivo-tommy')$$);
select cron.schedule('fg-catalogo-vivo-tommy-2210', '10 22 * * *', $$select public.fg_cron_llamar('/api/cron/catalogo-vivo-tommy')$$);
select cron.schedule('fg-catalogo-vivo-calvin-1255', '55 12 * * *', $$select public.fg_cron_llamar('/api/cron/catalogo-vivo-calvin')$$);
select cron.schedule('fg-catalogo-vivo-calvin-1555', '55 15 * * *', $$select public.fg_cron_llamar('/api/cron/catalogo-vivo-calvin')$$);
select cron.schedule('fg-catalogo-vivo-calvin-1700', '0 17 * * *', $$select public.fg_cron_llamar('/api/cron/catalogo-vivo-calvin')$$);
select cron.schedule('fg-catalogo-vivo-calvin-2125', '25 21 * * *', $$select public.fg_cron_llamar('/api/cron/catalogo-vivo-calvin')$$);
select cron.schedule('fg-catalogo-vivo-calvin-2212', '12 22 * * *', $$select public.fg_cron_llamar('/api/cron/catalogo-vivo-calvin')$$);
select cron.schedule('fg-catalogo-vivo-reebok-1255', '55 12 * * *', $$select public.fg_cron_llamar('/api/cron/catalogo-vivo-reebok')$$);
select cron.schedule('fg-catalogo-vivo-reebok-1700', '0 17 * * *', $$select public.fg_cron_llamar('/api/cron/catalogo-vivo-reebok')$$);
select cron.schedule('fg-catalogo-vivo-reebok-2100', '0 21 * * *', $$select public.fg_cron_llamar('/api/cron/catalogo-vivo-reebok')$$);
select cron.schedule('fg-catalogo-vivo-reebok-2214', '14 22 * * *', $$select public.fg_cron_llamar('/api/cron/catalogo-vivo-reebok')$$);
select cron.schedule('fg-catalogo-vivo-joybees-1255', '55 12 * * *', $$select public.fg_cron_llamar('/api/cron/catalogo-vivo-joybees')$$);
