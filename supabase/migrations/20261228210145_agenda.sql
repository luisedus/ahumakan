-- Agenda: un día fijo por zona y un cliente por horario. Los pedidos repetidos apartan solos su siguiente fecha.
alter table public.ajustes
  add column hora_inicio time not null default '14:00',
  add column entregas_por_hora int not null default 3 check (entregas_por_hora between 1 and 12),
  add column entregas_por_dia int not null default 20 check (entregas_por_dia between 1 and 200),
  add column semanas_agenda int not null default 3 check (semanas_agenda between 1 and 8);

create table public.zonas (
  id text primary key,
  nombre text not null,
  dia int not null check (dia between 1 and 7) -- 1 = lunes, 7 = domingo
);
insert into public.zonas values ('norte','Norte',1), ('centro','Centro',3), ('sur','Sur',4), ('poniente','Poniente',5), ('oriente','Oriente',6);
create table public.dias_sin_entrega (dia date primary key);

alter table public.pedidos
  add column zona_id text references public.zonas (id),
  add column entrega_dia date,
  add column entrega_hora time,
  add column repetir_semanas int check (repetir_semanas in (1, 2, 4)),
  add column automatico boolean not null default false,
  add column anterior_id uuid unique references public.pedidos (id) on delete set null;
create index on public.pedidos (zona_id);
-- Aquí se garantiza que un horario no se repita.
create unique index un_cliente_por_horario on public.pedidos (entrega_dia, entrega_hora) where estado <> 'cancelado' and entrega_hora is not null;

insert into public.productos (id, nombre, presentacion, kg, precio) values
  ('saz_salmon','Sazonador de salmón','Pieza',0,80), ('saz_res','Sazonador de res','Pieza',0,80);

alter table public.avisos drop constraint avisos_pedido_id_key, drop constraint avisos_tipo_check;
alter table public.avisos add constraint avisos_tipo_check check (tipo in ('recordatorio', 'beneficio', 'seguimiento')), add unique (pedido_id, tipo);

create function privado.hoy() returns date language sql stable set search_path = '' as $$ select (now() at time zone 'America/Mexico_City')::date $$;

create function privado.horas() returns setof time language sql stable security definer set search_path = '' as $$
  select a.hora_inicio + (i * interval '1 minute' * (60.0 / a.entregas_por_hora)) from public.ajustes a, generate_series(0, a.entregas_por_dia - 1) i
$$;

-- Un pedido de la página sin confirmar aparta su horario por 24 horas.
create function privado.ocupado(d date, h time) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.pedidos where entrega_dia = d and entrega_hora = h and estado <> 'cancelado'
    and (estado <> 'pendiente' or automatico or creado_en > now() - interval '24 hours'))
$$;

-- Solo dice qué horarios están libres, nunca quién tiene los demás.
create function public.horarios_libres(zona text) returns table (dia date, hora time)
language sql stable security definer set search_path = '' as $$
  select d::date, h from public.zonas z, public.ajustes a,
    generate_series(privado.hoy() + 1, privado.hoy() + a.semanas_agenda * 7, interval '1 day') d, privado.horas() h
  where z.id = zona and extract(isodow from d) = z.dia
    and not exists (select 1 from public.dias_sin_entrega s where s.dia = d::date)
    and not privado.ocupado(d::date, h)
  order by 1, 2
$$;

create or replace function public.crear_pedido(pedido jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  nuevo uuid := (pedido ->> 'id')::uuid;
  tel text := right(regexp_replace(coalesce(pedido ->> 'telefono', ''), '[^0-9]', '', 'g'), 10);
  muni text := pedido ->> 'municipio';
  entrega text := pedido ->> 'entrega';
  casa boolean := entrega = 'domicilio' and muni = (select municipio from public.ajustes);
  zona text := case when casa then nullif(pedido ->> 'zona', '') end;
  d date := case when zona is not null then nullif(pedido ->> 'dia', '')::date end;
  h time := case when d is not null then nullif(pedido ->> 'hora', '')::time end;
  sub numeric; kilos numeric; lineas int; frec boolean; reg boolean; c record;
begin
  if nuevo is null then raise exception 'Falta el id del pedido'; end if;
  if entrega is null or entrega not in ('punto', 'domicilio') then raise exception 'Entrega no válida'; end if;
  if jsonb_typeof(pedido -> 'productos') is distinct from 'object' then raise exception 'Pedido sin productos'; end if;
  if exists (select 1 from public.pedidos where id = nuevo) then return jsonb_build_object('repetido', true); end if;
  -- Freno a pedidos falsos en masa y a quien aparte muchos horarios.
  if (select count(*) from public.pedidos where telefono = tel and creado_en > now() - interval '1 hour') >= 6
    or (select count(*) from public.pedidos where creado_en > now() - interval '1 hour') >= 120
    or (h is not null and (select count(*) from public.pedidos where telefono = tel and estado = 'pendiente' and not automatico
      and entrega_hora is not null and creado_en > now() - interval '24 hours') >= 3)
  then raise exception 'Demasiados pedidos, intenta más tarde'; end if;

  reg := exists (select 1 from public.clientes where id = uid);
  if not reg then uid := null; end if;
  select sum(p.precio * x.value::int), sum(p.kg * x.value::int), count(*) into sub, kilos, lineas
    from jsonb_each_text(pedido -> 'productos') x join public.productos p on p.id = x.key and p.disponible
    where x.value::int between 1 and 100;
  if coalesce(lineas, 0) = 0 or lineas <> (select count(*) from jsonb_object_keys(pedido -> 'productos'))
  then raise exception 'Hay un producto que no está disponible'; end if;

  if h is not null then
    if not exists (select 1 from public.horarios_libres(zona) l where l.dia = d and l.hora = h) then raise exception 'HORARIO_OCUPADO'; end if;
    -- Libera el horario de un pedido que nadie confirmó en 24 horas.
    update public.pedidos set entrega_hora = null where entrega_dia = d and entrega_hora = h and estado = 'pendiente';
  end if;

  frec := privado.es_frecuente(uid, tel);
  select * into c from privado.cotizar(entrega, null, muni, sub, kilos, reg, frec);
  begin
    insert into public.pedidos (id, cliente_id, nombre, telefono, direccion, municipio, entrega, subtotal, descuento, envio, kg, frecuente, avisar, gramos_dia,
      zona_id, entrega_dia, entrega_hora, repetir_semanas)
    values (nuevo, uid, trim(pedido ->> 'nombre'), tel,
      case when entrega = 'punto' then null else pedido ->> 'direccion' end, muni, entrega, sub, c.descuento, c.envio, kilos, frec,
      coalesce((pedido ->> 'avisar')::boolean, false), nullif(pedido ->> 'gramos_dia', '')::int,
      zona, d, h, case when h is not null then nullif(pedido ->> 'repetir', '')::int end);
  exception when unique_violation then raise exception 'HORARIO_OCUPADO';
  end;
  insert into public.pedido_productos (pedido_id, producto_id, cantidad, precio)
    select nuevo, p.id, x.value::int, p.precio
    from jsonb_each_text(pedido -> 'productos') x join public.productos p on p.id = x.key;
  return jsonb_build_object('repetido', false);
end $$;

-- Al confirmar: aparta la siguiente fecha si se repite, o programa el recordatorio. Al entregar la primera compra: seguimiento al tercer día.
create or replace function privado.programar_aviso() returns trigger
language plpgsql security definer set search_path = '' as $$
declare antes int := (select dias_aviso_antes from public.ajustes); dias int; sig uuid; d date; h time; c record; sub numeric; kilos numeric;
begin
  if new.estado = old.estado then return new; end if;
  if new.estado = 'cancelado' then
    delete from public.avisos where pedido_id = new.id and enviado_en is null;
  elsif new.estado = 'confirmado' then
    delete from public.avisos a using public.pedidos p
      where a.pedido_id = p.id and p.telefono = new.telefono and p.id <> new.id and a.enviado_en is null and a.tipo = 'recordatorio';
    if new.repetir_semanas is not null and new.entrega_dia is not null then
      if not exists (select 1 from public.pedidos where anterior_id = new.id) then
        d := new.entrega_dia + 7 * new.repetir_semanas;
        -- Su misma hora; si está ocupada, la más cercana de ese día. Sin lugar o sin entrega, el dueño la asigna.
        select x into h from privado.horas() x where not privado.ocupado(d, x)
          and not exists (select 1 from public.dias_sin_entrega s where s.dia = d)
          order by abs(extract(epoch from x - new.entrega_hora)), x limit 1;
        select sum(p.precio * l.cantidad), sum(p.kg * l.cantidad) into sub, kilos
          from public.pedido_productos l join public.productos p on p.id = l.producto_id where l.pedido_id = new.id;
        select * into c from privado.cotizar(new.entrega, null, new.municipio, sub, kilos, new.cliente_id is not null, new.frecuente);
        sig := gen_random_uuid();
        insert into public.pedidos (id, cliente_id, nombre, telefono, direccion, municipio, entrega, subtotal, descuento, envio, kg, frecuente, avisar, gramos_dia,
          zona_id, entrega_dia, entrega_hora, repetir_semanas, automatico, anterior_id)
        values (sig, new.cliente_id, new.nombre, new.telefono, new.direccion, new.municipio, new.entrega, sub, c.descuento, c.envio, kilos, new.frecuente, new.avisar, new.gramos_dia,
          new.zona_id, d, h, new.repetir_semanas, true, new.id);
        insert into public.pedido_productos select sig, l.producto_id, l.cantidad, p.precio
          from public.pedido_productos l join public.productos p on p.id = l.producto_id where l.pedido_id = new.id;
      end if;
    elsif new.avisar and new.kg > 0 then
      dias := coalesce(floor(new.kg * 1000 / new.gramos_dia)::int, 30);
      insert into public.avisos (pedido_id, para_el) values (new.id, coalesce(new.entrega_dia, privado.hoy()) + greatest(1, dias - antes))
        on conflict (pedido_id, tipo) do nothing;
    end if;
  elsif new.estado = 'entregado' and new.avisar
    and not exists (select 1 from public.pedidos where telefono = new.telefono and estado = 'entregado' and id <> new.id) then
    insert into public.avisos (pedido_id, tipo, para_el) values (new.id, 'seguimiento', privado.hoy() + 3) on conflict (pedido_id, tipo) do nothing;
  end if;
  return new;
end $$;

create function public.soy_dueno() returns boolean language sql stable set search_path = '' as $$ select privado.es_dueno() $$;

alter table public.zonas enable row level security;
alter table public.dias_sin_entrega enable row level security;
revoke all on public.zonas, public.dias_sin_entrega from anon, authenticated;
grant select on public.zonas, public.dias_sin_entrega to anon, authenticated;
grant update (nombre, dia) on public.zonas to authenticated;
grant insert, delete on public.dias_sin_entrega to authenticated;
grant update (zona_id, entrega_dia, entrega_hora, repetir_semanas) on public.pedidos to authenticated;
revoke all on function privado.hoy(), privado.horas(), privado.ocupado(date, time) from public, anon, authenticated;
revoke all on function public.horarios_libres(text), public.soy_dueno() from public;
grant execute on function public.horarios_libres(text), public.soy_dueno() to anon, authenticated;
create policy "todos leen" on public.zonas for select to anon, authenticated using (true);
create policy "dueño cambia" on public.zonas for update to authenticated using ((select privado.es_dueno())) with check ((select privado.es_dueno()));
create policy "todos leen" on public.dias_sin_entrega for select to anon, authenticated using (true);
create policy "dueño agrega" on public.dias_sin_entrega for insert to authenticated with check ((select privado.es_dueno()));
create policy "dueño quita" on public.dias_sin_entrega for delete to authenticated using ((select privado.es_dueno()));
