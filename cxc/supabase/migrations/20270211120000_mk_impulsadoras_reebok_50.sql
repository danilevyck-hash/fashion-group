-- Marketing › Impulsadoras de Reebok al 50 % (1-dic-2026, Daniel: «A Reebok
-- ponle todo 50 % a las impulsadoras, de 100 a 50»).
--
-- Los pagos de impulsadora de Reebok (marca RBK) que siguen vivos, sin
-- porcentaje escrito (NULL = 100 %) y SOLO en períodos abiertos pasan a
-- `pct_a_la_marca = 50`. El total del pago NO cambia (es lo que se le pagó a
-- ella); cambia lo que se le cobra a Reebok.
--
-- Medido el 1-dic-2026 (solo lectura): 8 filas, Yeisbeth may–dic 2026, $900
-- c/u = $7.200 por cobrar → $3.600. Las 8 en «Período 2026 [abierto]»; ninguna
-- en un período cerrado. Tommy, Calvin y Joybees no se tocan.
--
-- Los pagos nuevos ya nacen al 50 % por el código
-- (`lib/ui/marketing-2026-12.ts › PCT_IMPULSADORA_POR_MARCA`).

UPDATE mk_facturas f
SET pct_a_la_marca = 50
WHERE f.impulsadora_id IS NOT NULL
  AND f.anulado_en IS NULL
  AND f.pct_a_la_marca IS NULL
  AND EXISTS (
    SELECT 1 FROM mk_factura_marcas fm
    JOIN mk_marcas m ON m.id = fm.marca_id
    WHERE fm.factura_id = f.id AND m.codigo = 'RBK'
  )
  AND NOT EXISTS (
    SELECT 1 FROM mk_periodo_documentos pd
    JOIN mk_periodos p ON p.id = pd.periodo_id
    WHERE pd.documento_id = f.id AND p.estado <> 'abierto'
  );
