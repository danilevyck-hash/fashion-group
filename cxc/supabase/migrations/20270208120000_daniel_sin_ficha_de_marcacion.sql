-- Daniel no marca asistencia (29-nov-2026, «sí» de Daniel).
-- 1) Su usuario deja de estar atado a la ficha 52. La ficha 52 y sus 13 marcas
--    NO se tocan.
-- 2) Se borra la suscripción de avisos de marcación vieja a nombre de la ficha
--    52 (la tabla no tiene soft delete): UNA fila, por id; el aparato es solo
--    el de Daniel (su aviso general en `push_suscripciones_usuario` se queda).

UPDATE fg_users
   SET empleado_codigo = NULL
 WHERE id = '10948974-05bb-4e58-b708-a450cfd45d6c'
   AND name = 'daniel'
   AND empleado_codigo = '52';

DELETE FROM marcacion_push_suscripciones
 WHERE id = '2d4932d5-a8fe-4801-ae81-7dcf50ac7afc'
   AND empleado_codigo = '52';
