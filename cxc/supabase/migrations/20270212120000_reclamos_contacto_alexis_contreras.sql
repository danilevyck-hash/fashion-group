-- Reclamos (1-dic-2026, Daniel): Alexis Contreras <acontreras@aswgr.com> va
-- junto a Isaac Amar en «Para» de Vistana International y Fashion Wear.
-- El sistema usa UN contacto por empresa; «Para» acepta varios correos con coma.
-- Toca 2 filas. El saludo sale «Estimados Isaac Amar y Alexis Contreras,».
UPDATE reclamo_contactos
SET correo = 'iamar@aswgr.com, acontreras@aswgr.com',
    nombre_contacto = 'Isaac Amar y Alexis Contreras'
WHERE id IN ('d35b31cc-3dab-468e-a564-9b55b2e6e98e', '3324a0f7-73dd-4c1b-ac67-f0baa23f4887');
