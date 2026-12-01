-- ============================================================================
-- Marketing › las fotos del gasto de Angela (1-dic-2026). Daniel: «sí».
--
-- Con #956 las fotos subidas desde «Editar factura» quedaron como foto de la
-- tienda GENERAL, sin factura ni período: Editar no las mostraba y el ZIP no
-- las llevaba (#962 lo arregló para las nuevas). Estas 4 se cuelgan de SU
-- factura como `foto_instalacion` (la foto del gasto), por la hora en que
-- subieron (~3 s después de guardar cada factura):
--   0000007996 ← las dos «WhatsApp Image …» (15:41:03 y 15:41:55)
--   0000008065 ← «habaldor» 15:46:19
--   0000008235 ← «habaldor» 15:49:26
-- Solo toca filas que siguen sin factura: repetirla no hace nada.
-- ============================================================================

UPDATE mk_adjuntos SET tipo = 'foto_instalacion', factura_id = 'ce9dab98-da7a-437c-945a-77d42753460a'
 WHERE id IN ('34de64e5-e9ed-42c5-85be-dac6eac01309', 'a930d776-386f-46aa-b221-99e825f11616')
   AND factura_id IS NULL;

UPDATE mk_adjuntos SET tipo = 'foto_instalacion', factura_id = '780034c7-931e-4e49-b905-a347b0d0d1c9'
 WHERE id = '3ba195ae-97fd-47f1-acba-a968437daca0' AND factura_id IS NULL;

UPDATE mk_adjuntos SET tipo = 'foto_instalacion', factura_id = 'c2451ff3-85d7-446a-9028-d8fb3945c34c'
 WHERE id = 'd1b37946-b21b-491a-a81a-720ae9e792b8' AND factura_id IS NULL;
