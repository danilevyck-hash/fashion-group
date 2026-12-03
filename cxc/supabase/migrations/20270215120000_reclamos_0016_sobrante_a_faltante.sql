-- Reclamos (3-dic-2026, Daniel): REC-2026-0016 (Fashion Wear) tenía sus 6 renglones
-- como «sobrante», pero American Fashion Wear lo acreditó ($196,79, 11-sep-2026):
-- era un faltante mal rotulado, y con la separación de sobrantes (#974) salía mal.
-- YA APLICADO en producción el 3-dic-2026 (6 filas). El archivo es la historia;
-- es idempotente: repetirlo no toca nada porque ya no quedan en «sobrante».
UPDATE reclamo_items
SET motivo = 'Faltante de Mercancía'
WHERE id IN ('53f37d44-0b66-469c-9e06-6ffad624de7c','df71814d-1424-46aa-88a1-a2dfda11f477','948d713a-3de8-4303-9983-78fb3376a633','8fae382d-56a0-4ff8-8f7f-fae41d7d59e0','2355f680-d70c-47af-afc8-145b76b54d31','08ea80f4-26ee-4129-a6ba-c76258317d9d')
  AND motivo = 'sobrante';
