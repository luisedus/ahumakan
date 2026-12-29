-- Prueba reglas y permisos, y deshace todo al final. Falla con un error si algo no cumple.
begin;
insert into auth.users (id, email) values ('a0000000-0000-4000-8000-000000000001','ana@prueba.test'), ('b0000000-0000-4000-8000-000000000002','beto@prueba.test'), ('d0000000-0000-4000-8000-000000000003','dueno@prueba.test');
insert into privado.duenos values ('d0000000-0000-4000-8000-000000000003');
create function pg_temp.ok(b boolean, t text) returns void language plpgsql as $$ begin if b is not true then raise exception 'FALLA: %', t; end if; end $$;
create function pg_temp.niega(q text, t text) returns void language plpgsql as $$ declare n int; begin
  begin execute q; get diagnostics n = row_count; exception when others then return; end;
  if n > 0 then raise exception 'FALLA, se permitió: %', t; end if; end $$;
create function pg_temp.soy(u text) returns void language sql as $$ select set_config('request.jwt.claims', case when u is null then '' else json_build_object('sub', u, 'role', 'authenticated')::text end, true) $$;
grant execute on all functions in schema pg_temp to anon, authenticated;

-- Invitado: puede pedir, no puede leer pedidos ni clientes.
set local role anon; select pg_temp.soy(null);
select public.crear_pedido('{"id":"10000000-0000-4000-8000-000000000001","nombre":"Invitada","telefono":"449 111 2233","entrega":"domicilio","municipio":"Aguascalientes","direccion":"Calle 1","productos":{"res-1":5},"precio":1,"total":1,"estado":"confirmado"}');
select public.crear_pedido('{"id":"10000000-0000-4000-8000-000000000001","nombre":"Invitada","telefono":"4491112233","entrega":"domicilio","productos":{"res-1":9}}');
select pg_temp.niega('select * from public.pedidos', 'invitado lee pedidos');
select pg_temp.niega('select * from public.clientes', 'invitado lee clientes');
select pg_temp.niega($$select public.crear_pedido('{"id":"10000000-0000-4000-8000-000000000009","nombre":"X","telefono":"123","entrega":"punto","productos":{"res-1":1}}')$$, 'teléfono corto');
select pg_temp.niega($$select public.crear_pedido('{"id":"10000000-0000-4000-8000-000000000009","nombre":"X","telefono":"4491112233","entrega":"punto","productos":{"res-1":-5}}')$$, 'cantidad negativa');
select pg_temp.niega($$select public.crear_pedido('{"id":"10000000-0000-4000-8000-000000000009","nombre":"X","telefono":"4491112233","entrega":"punto","productos":{"nada":1}}')$$, 'producto inexistente');
select pg_temp.niega($$insert into public.comentarios (nombre, estrellas, texto) values ('X',5,'x')$$, 'invitado comenta directo');
select pg_temp.niega($$select public.crear_pedido('{"id":"10000000-0000-4000-8000-000000000009","nombre":"X","telefono":"4491112233","entrega":"domicilio","municipio":"Aguascalientes","productos":{"res-1":4}}')$$, 'domicilio bajo el mínimo');
select pg_temp.niega('select cliente_id from public.comentarios', 'cliente_id de comentarios');
reset role;
select pg_temp.ok((select subtotal=300 and envio=30 and descuento=0 and total=330 and estado='pendiente' and cliente_id is null and telefono='4491112233' from public.pedidos where id='10000000-0000-4000-8000-000000000001'), 'pedido de invitado');

-- Ana, registrada: 65 % menos de envío, y 5 % menos en compra grande con envío gratis.
set local role authenticated; select pg_temp.soy('a0000000-0000-4000-8000-000000000001');
select public.crear_pedido('{"id":"20000000-0000-4000-8000-000000000001","nombre":"Ana","telefono":"4492223344","entrega":"domicilio","municipio":"Aguascalientes","direccion":"Calle 2","productos":{"res-1":5}}');
select public.crear_pedido('{"id":"20000000-0000-4000-8000-000000000002","nombre":"Ana","telefono":"4492223344","entrega":"domicilio","municipio":"Aguascalientes","direccion":"Calle 2","productos":{"pk10":1},"avisar":true,"gramos_dia":500}');
select pg_temp.ok((select envio=30 and descuento=0 from public.pedidos where id='20000000-0000-4000-8000-000000000001'), 'envío registrado');
select pg_temp.ok((select envio=0 and descuento=29.5 and total=560.5 from public.pedidos where id='20000000-0000-4000-8000-000000000002'), 'compra grande');
select pg_temp.ok((select count(*)=2 from public.pedidos) and (select count(*)=2 from public.pedido_productos), 'ana ve solo lo suyo');
select pg_temp.ok((select count(*)=1 from public.clientes), 'ana ve solo su ficha');
update public.clientes set nombre='Ana', telefono='4492223344';
select pg_temp.niega($$update public.pedidos set estado='confirmado'$$, 'cliente confirma su pedido');
select pg_temp.niega($$update public.ajustes set descuento_envio=1$$, 'cliente cambia ajustes');
select pg_temp.niega($$update public.productos set precio=1$$, 'cliente cambia precios');
select pg_temp.niega($$insert into privado.duenos values ('a0000000-0000-4000-8000-000000000001')$$, 'cliente se hace dueño');
select pg_temp.niega($$insert into public.comentarios (nombre,estrellas,texto,aprobado) values ('Ana',5,'x',true)$$, 'cliente se aprueba');
insert into public.comentarios (nombre, estrellas, texto) values ('Ana',5,'Muy bien');
insert into public.perros (nombre, peso) values ('Toby', 20);

-- Beto no ve nada de Ana.
select pg_temp.soy('b0000000-0000-4000-8000-000000000002');
select pg_temp.ok((select count(*)=0 from public.pedidos) and (select count(*)=0 from public.pedido_productos) and (select count(*)=0 from public.perros) and (select count(*)=0 from public.comentarios) and (select count(*)=0 from public.avisos), 'beto no ve a ana');
select pg_temp.niega($$update public.clientes set nombre='x' where id='a0000000-0000-4000-8000-000000000001'$$, 'beto cambia a ana');
select pg_temp.niega($$insert into public.perros (cliente_id,nombre) values ('a0000000-0000-4000-8000-000000000001','x')$$, 'beto agrega perro a ana');

-- El dueño ve y confirma todo; eso programa el recordatorio.
select pg_temp.soy('d0000000-0000-4000-8000-000000000003');
select pg_temp.ok((select count(*)=3 from public.pedidos where telefono in ('4491112233','4492223344')), 'dueño ve pedidos');
update public.pedidos set estado='confirmado' where telefono='4492223344';
select pg_temp.ok((select count(*)=1 and min(para_el)=(now() at time zone 'America/Mexico_City')::date+16 from public.avisos), 'recordatorio a 21 días menos 5');
update public.pedidos set estado='cancelado' where id='20000000-0000-4000-8000-000000000002';
select pg_temp.ok((select count(*)=0 from public.avisos), 'cancelar quita el aviso');
update public.comentarios set aprobado=true;
set local role anon; select pg_temp.soy(null);
select pg_temp.ok((select count(*)=1 from public.comentarios), 'comentario aprobado es público');
reset role;

-- Cliente frecuente, con los mismos casos que las pruebas de la página.
create function pg_temp.frec(l numeric[]) returns boolean language plpgsql as $$ declare i int; begin
  delete from public.pedidos where telefono='4490000000';
  for i in 1..coalesce(array_length(l,1),0) loop insert into public.pedidos (id,nombre,telefono,entrega,subtotal,kg,estado,creado_en)
    values (gen_random_uuid(),'F','4490000000','punto',60,l[i][2],'confirmado',now()-l[i][1]*interval '1 day'); end loop;
  return privado.es_frecuente(null,'4490000000'); end $$;
select pg_temp.ok(pg_temp.frec('{{2,1},{15,1},{35,1},{50,1},{65,1},{80,1},{95,1}}'), 'constante');
select pg_temp.ok(not pg_temp.frec('{{2,1},{15,1},{35,1},{50,1},{65,1},{80,1}}'), 'sin antigüedad');
select pg_temp.ok(not pg_temp.frec('{{2,1},{15,1},{35,1},{65,1},{80,1},{95,1}}'), 'falla un mes');
select pg_temp.ok(pg_temp.frec('{{45,10.5},{100,10.5}}'), 'grandes');
select pg_temp.ok(not pg_temp.frec('{{70,10.5},{100,10.5}}'), 'hueco largo');
select pg_temp.ok(not pg_temp.frec('{{45,6.5},{100,6.5}}'), '6.5 no es grande');
select pg_temp.ok(pg_temp.frec('{{45,7},{100,7}}'), '7 es grande');
select pg_temp.ok(not pg_temp.frec('{}'), 'sin pedidos');
select pg_temp.ok((select envio=0 and descuento=0 from privado.cotizar('punto',null,null,60,1,true,false)), 'punto sin mínimo');
select pg_temp.ok((select envio=30 from privado.cotizar('domicilio',null,'Aguascalientes',370,6.5,true,true)), 'frecuente paga envío');
select pg_temp.ok((select envio is null and descuento=0 from privado.cotizar('domicilio',null,'Calvillo',590,10.5,true,false)), 'otro municipio por confirmar');
select pg_temp.ok((select envio=50 from privado.cotizar('domicilio',null,'Jesús María',370,6.5,true,false)) and (select envio=0 from privado.cotizar('domicilio',null,'Jesús María',590,10.5,true,false)), 'Jesús María');
select pg_temp.ok((select envio=0 and descuento=29.5 from privado.cotizar('punto',null,null,590,10.5,true,false)), 'grande en el punto');

-- ---------- Agenda ----------
delete from public.pedidos;
create temp table lib as select * from public.horarios_libres('norte'); grant select on lib to anon, authenticated;
select pg_temp.ok((select count(distinct dia)=3 and count(*)=60 and min(hora)='14:00' and max(hora)='20:20' and bool_and(extract(isodow from dia)=1) and min(dia)>privado.hoy() from lib), '3 lunes con 20 horarios');
create function pg_temp.pide(n int, tel text, zona text, dia date, hora text, rep int default null) returns void language sql as $$
  select public.crear_pedido(jsonb_build_object('id','30000000-0000-4000-8000-0000000000'||lpad(n::text,2,'0'),'nombre','Agenda','telefono',tel,'entrega','domicilio','municipio','Aguascalientes','direccion','Calle',
    'zona',zona,'dia',dia,'hora',hora,'repetir',rep,'avisar',true,'gramos_dia',500,'productos','{"res-1":5}'::jsonb)) $$;
grant execute on all functions in schema pg_temp to anon, authenticated;
set local role anon; select pg_temp.soy(null);
select pg_temp.pide(1,'4491000001','norte',(select min(dia) from lib),'14:00',2);
select pg_temp.niega($$select pg_temp.pide(2,'4491000002','norte',(select min(dia) from lib),'14:00')$$, 'horario repetido');
select pg_temp.niega($$select pg_temp.pide(2,'4491000002','norte',(select min(dia)+1 from lib),'14:00')$$, 'día de otra zona');
select pg_temp.niega($$select pg_temp.pide(2,'4491000002','norte',(select min(dia) from lib),'14:07')$$, 'hora inventada');
select pg_temp.niega($$select pg_temp.pide(2,'4491000002','norte',(select min(dia) from lib),'21:00')$$, 'fuera de horario');
select pg_temp.niega($$select pg_temp.pide(2,'4491000002','norte',(select min(dia)-7 from lib),'14:00')$$, 'día pasado');
select pg_temp.pide(2,'4491000002','norte',(select min(dia) from lib),'14:20');
select pg_temp.niega('insert into public.dias_sin_entrega values (current_date)', 'invitado bloquea días');
select pg_temp.niega('update public.zonas set dia=2', 'invitado cambia zonas');
select pg_temp.ok(not public.soy_dueno(), 'invitado no es dueño');
-- Alguien ocupa la fecha futura a las 14:00: el repetido toma la hora más cercana.
select pg_temp.pide(3,'4491000003','norte',(select min(dia)+14 from lib),'14:00');
set local role authenticated; select pg_temp.soy('d0000000-0000-4000-8000-000000000003');
select pg_temp.ok(public.soy_dueno(), 'dueño');
update public.pedidos set estado='confirmado' where telefono='4491000001';
select pg_temp.ok((select count(*)=1 from public.pedidos where automatico and estado='pendiente' and entrega_dia=(select min(dia)+14 from lib) and entrega_hora='14:20' and envio=30 and total=330), 'aparta la siguiente fecha');
select pg_temp.ok((select count(*)=2 from public.pedido_productos l join public.pedidos p on p.id=l.pedido_id where p.telefono='4491000001'), 'copia productos');
select pg_temp.ok((select count(*)=0 from public.avisos), 'repetido no necesita recordatorio');
update public.pedidos set estado='entregado' where id='30000000-0000-4000-8000-000000000001';
select pg_temp.ok((select count(*)=1 and min(tipo)='seguimiento' and min(para_el)=(now() at time zone 'America/Mexico_City')::date+3 from public.avisos), 'seguimiento al tercer día');
update public.pedidos set estado='confirmado' where automatico and telefono='4491000001';
update public.pedidos set estado='entregado' where automatico and estado='confirmado';
select pg_temp.ok((select count(*)=1 from public.avisos), 'seguimiento solo en la primera compra');
insert into public.dias_sin_entrega select min(dia)+7 from lib;
select pg_temp.ok((select count(distinct dia)=2 from public.horarios_libres('norte')), 'día bloqueado no se ofrece');
update public.pedidos set estado='cancelado' where telefono='4491000002';
select pg_temp.ok((select count(*)=1 from public.horarios_libres('norte') where dia=(select min(dia) from lib) and hora='14:20'), 'cancelar libera el horario');
reset role;
-- Un pendiente viejo suelta su horario.
update public.pedidos set creado_en=now()-interval '25 hours' where telefono='4491000003';
select pg_temp.pide(4,'4491000004','norte',(select min(dia)+14 from lib),'14:00');
select pg_temp.ok((select entrega_hora is null from public.pedidos where telefono='4491000003'), 'libera pendiente viejo');

-- ---------- Cobro (CLABE inventada, solo para probar) ----------
select pg_temp.ok(not public.acepta_transferencia(), 'sin datos no se ofrece');
select pg_temp.niega($$update public.cobro set clabe='000000000000000001'$$, 'CLABE con dígito incorrecto');
select pg_temp.niega($$update public.cobro set clabe='1234'$$, 'CLABE corta');
update public.cobro set clabe='032180000118359719', titular='Prueba', banco='Banco';
set local role anon; select pg_temp.soy(null);
select pg_temp.ok(public.acepta_transferencia(), 'se ofrece');
select pg_temp.niega('select * from public.cobro', 'invitado lee cobro');
select pg_temp.ok(public.pagar_por_transferencia('30000000-0000-4000-8000-000000000099') is null, 'pedido inexistente');
select pg_temp.ok((public.pagar_por_transferencia('30000000-0000-4000-8000-000000000004')->>'total')::numeric=330, 'datos con su total');
set local role authenticated; select pg_temp.soy('b0000000-0000-4000-8000-000000000002');
select pg_temp.niega('select * from public.cobro', 'cliente lee cobro');
select pg_temp.niega($$update public.pedidos set pagado_en=now()$$, 'cliente se marca pagado');
select pg_temp.soy('d0000000-0000-4000-8000-000000000003');
select pg_temp.niega($$update public.cobro set banco='x'$$, 'la CLABE no se cambia desde la página');
update public.pedidos set pagado_en=now() where id='30000000-0000-4000-8000-000000000004';
select pg_temp.ok(public.pagar_por_transferencia('30000000-0000-4000-8000-000000000004') is null, 'pagado ya no da datos');
reset role;

-- ---------- Mercado Pago ----------
delete from public.pedidos;
set local role anon; select pg_temp.soy(null);
select pg_temp.pide(5,'4491000005','norte',(select min(dia) from lib),'15:00');
select pg_temp.niega($$select public.registrar_pago('30000000-0000-4000-8000-000000000005','1','approved',330)$$, 'invitado se registra un pago');
select pg_temp.ok((public.estado_pedido('30000000-0000-4000-8000-000000000005')->>'pagado')='false' and public.estado_pedido('30000000-0000-4000-8000-000000000099') is null, 'estado del pedido');
set local role authenticated; select pg_temp.soy('b0000000-0000-4000-8000-000000000002');
select pg_temp.niega($$select public.registrar_pago('30000000-0000-4000-8000-000000000005','1','approved',330)$$, 'cliente se registra un pago');
reset role;
create function pg_temp.mp(pago text, e text, m numeric) returns text language sql as $$ select public.registrar_pago('30000000-0000-4000-8000-000000000005',pago,e,m) $$;
create function pg_temp.es(e text, pagado boolean, pe text) returns boolean language sql as $$ select estado=e and (pagado_en is not null)=pagado and pago_estado=pe from public.pedidos where id='30000000-0000-4000-8000-000000000005' $$;
select pg_temp.ok(pg_temp.mp('1','pending',330)='pending' and pg_temp.es('pendiente',false,'pending'), 'pendiente no confirma');
select pg_temp.ok(pg_temp.mp('1','approved',329)='incompleto' and pg_temp.es('pendiente',false,'incompleto'), 'de menos no confirma');
select pg_temp.ok(pg_temp.mp('1','approved',330)='pagado' and pg_temp.es('confirmado',true,'approved'), 'pagado confirma');
select pg_temp.ok(pg_temp.mp('1','approved',330)='ya registrado', 'aviso repetido');
select pg_temp.ok(pg_temp.mp('2','rejected',330)='rejected' and pg_temp.es('confirmado',true,'approved'), 'otro intento no lo quita');
select pg_temp.ok(pg_temp.mp('3','approved',330)='pago doble' and pg_temp.es('confirmado',true,'pago doble'), 'pago doble');
select pg_temp.ok(pg_temp.mp('1','refunded',330)='devuelto' and pg_temp.es('confirmado',false,'refunded'), 'devolución');
select 'TODO BIEN' as resultado;
rollback;
