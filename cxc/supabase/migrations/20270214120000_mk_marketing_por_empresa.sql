-- Marketing por EMPRESA (1-dic-2026, Daniel: aprobado).
-- Solo cambia el NOMBRE visible de 5 marcas y nace Fashion Shoes (en cero).
-- Los códigos (TH, CK, KL, RBK, J) NO cambian: reglas, sellos, ZIP y rutas los leen.
-- La empresa que paga cada una ya coincide (fashion_wear, vistana, active_wear, active_shoes, joystep).
-- Ningún gasto, período ni monto se toca.
--
-- Filas: mk_marcas 5 UPDATE + 1 INSERT · mk_periodos 1 INSERT.

begin;

update mk_marcas set nombre = 'Fashion Wear' where codigo = 'TH'  and nombre = 'Tommy Hilfiger'; -- 1
update mk_marcas set nombre = 'Vistana'      where codigo = 'CK'  and nombre = 'Calvin Klein';   -- 1
update mk_marcas set nombre = 'Active Shoes' where codigo = 'RBK' and nombre = 'Reebok';         -- 1
update mk_marcas set nombre = 'Joystep'      where codigo = 'J'   and nombre = 'Joybees';        -- 1
update mk_marcas set nombre = 'Active Wear'  where codigo = 'KL'  and nombre = 'Karl Lagerfeld'; -- 1

insert into mk_marcas (nombre, codigo, empresa_codigo, activo, tipo)
values ('Fashion Shoes', 'FS', 'fashion_shoes', true, 'externa')
on conflict (codigo) do nothing;                                                                  -- 1

-- Su período abierto, para que tenga dónde caer el primer gasto (uno abierto por clave: índice único).
insert into mk_periodos (proveedor_key, nombre, estado, abierto_en)
select 'FS', 'Desde el 1 dic 2026', 'abierto', '2026-12-01T05:00:00Z'
where not exists (select 1 from mk_periodos where proveedor_key = 'FS' and estado = 'abierto'); -- 1

commit;
