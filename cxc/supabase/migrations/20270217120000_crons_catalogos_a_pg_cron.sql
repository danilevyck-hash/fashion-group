-- Los 4 catálogos (Tommy, Calvin, Reebok, Joybees) pasan de 4 a 6 corridas al
-- día y se mudan de vercel.json a pg_cron (3-dic-2026, Daniel: «Si»).
-- Panamá: 9:35 · 11:24 · 12:45 · 2:30 · 2:59 · 4:55 p. m. — Tommy a la hora,
-- Calvin +2, Reebok +4, Joybees +6 (salvo 12:45: los cuatro en el mismo
-- minuto; entre las facturas de 12:30 y la reconciliación de 1:00 no cabe
-- otro). Cada minuto queda a ≥15 de todo cron que toca la MISMA empresa
-- (`SEPARACION_MINIMA_MIN`); el registro es SWITCH_CRON_ENTRADAS con
-- `origen: "pg_cron"` y el candado es cron-calendario.test.ts.
-- Depende de 20270118130000 (pg_cron, pg_net y `public.fg_cron_llamar`, con el
-- Bearer de Vault). Sin filas tocadas.
--
-- ══ ORDEN DE PUBLICACIÓN ════════════════════════════════════════════════════
-- Aplicar ESTA migración cerca de cuando se integra la solicitud que quita las
-- 16 entradas de vercel.json, dentro del hueco sin catálogos: de 03:05 a 14:30
-- UTC (10:05 p. m. → 9:30 a. m. de Panamá). Si la solicitud entra primero, ese
-- rato no corren los catálogos programados (abrir el catálogo igual trae la
-- disponibilidad). Pasadas las 14:30 UTC con las dos cosas a medias, las dos
-- fuentes disparan a la vez: NO hacerlo.
--
-- ══ VOLVER ATRÁS ════════════════════════════════════════════════════════════
--   select cron.unschedule(jobname) from cron.job where jobname ~ '^fg-(tommy|calvin|reebok|joybees)-catalogo-';
--   …y devolver las 16 entradas a vercel.json (git revert de la solicitud).

select cron.schedule('fg-tommy-catalogo-1435', '35 14 * * *', $$select public.fg_cron_llamar('/api/cron/tommy-catalogo')$$);
select cron.schedule('fg-calvin-catalogo-1437', '37 14 * * *', $$select public.fg_cron_llamar('/api/cron/calvin-catalogo')$$);
select cron.schedule('fg-reebok-catalogo-1439', '39 14 * * *', $$select public.fg_cron_llamar('/api/cron/reebok-catalogo')$$);
select cron.schedule('fg-joybees-catalogo-1441', '41 14 * * *', $$select public.fg_cron_llamar('/api/cron/joybees-catalogo')$$);
select cron.schedule('fg-tommy-catalogo-1624', '24 16 * * *', $$select public.fg_cron_llamar('/api/cron/tommy-catalogo')$$);
select cron.schedule('fg-calvin-catalogo-1626', '26 16 * * *', $$select public.fg_cron_llamar('/api/cron/calvin-catalogo')$$);
select cron.schedule('fg-reebok-catalogo-1628', '28 16 * * *', $$select public.fg_cron_llamar('/api/cron/reebok-catalogo')$$);
select cron.schedule('fg-joybees-catalogo-1630', '30 16 * * *', $$select public.fg_cron_llamar('/api/cron/joybees-catalogo')$$);
select cron.schedule('fg-tommy-catalogo-1745', '45 17 * * *', $$select public.fg_cron_llamar('/api/cron/tommy-catalogo')$$);
select cron.schedule('fg-calvin-catalogo-1745', '45 17 * * *', $$select public.fg_cron_llamar('/api/cron/calvin-catalogo')$$);
select cron.schedule('fg-reebok-catalogo-1745', '45 17 * * *', $$select public.fg_cron_llamar('/api/cron/reebok-catalogo')$$);
select cron.schedule('fg-joybees-catalogo-1745', '45 17 * * *', $$select public.fg_cron_llamar('/api/cron/joybees-catalogo')$$);
select cron.schedule('fg-tommy-catalogo-1930', '30 19 * * *', $$select public.fg_cron_llamar('/api/cron/tommy-catalogo')$$);
select cron.schedule('fg-calvin-catalogo-1932', '32 19 * * *', $$select public.fg_cron_llamar('/api/cron/calvin-catalogo')$$);
select cron.schedule('fg-reebok-catalogo-1934', '34 19 * * *', $$select public.fg_cron_llamar('/api/cron/reebok-catalogo')$$);
select cron.schedule('fg-joybees-catalogo-1936', '36 19 * * *', $$select public.fg_cron_llamar('/api/cron/joybees-catalogo')$$);
select cron.schedule('fg-tommy-catalogo-1959', '59 19 * * *', $$select public.fg_cron_llamar('/api/cron/tommy-catalogo')$$);
select cron.schedule('fg-calvin-catalogo-2001', '1 20 * * *', $$select public.fg_cron_llamar('/api/cron/calvin-catalogo')$$);
select cron.schedule('fg-reebok-catalogo-2003', '3 20 * * *', $$select public.fg_cron_llamar('/api/cron/reebok-catalogo')$$);
select cron.schedule('fg-joybees-catalogo-2005', '5 20 * * *', $$select public.fg_cron_llamar('/api/cron/joybees-catalogo')$$);
select cron.schedule('fg-tommy-catalogo-2155', '55 21 * * *', $$select public.fg_cron_llamar('/api/cron/tommy-catalogo')$$);
select cron.schedule('fg-calvin-catalogo-2157', '57 21 * * *', $$select public.fg_cron_llamar('/api/cron/calvin-catalogo')$$);
select cron.schedule('fg-reebok-catalogo-2159', '59 21 * * *', $$select public.fg_cron_llamar('/api/cron/reebok-catalogo')$$);
select cron.schedule('fg-joybees-catalogo-2201', '1 22 * * *', $$select public.fg_cron_llamar('/api/cron/joybees-catalogo')$$);
