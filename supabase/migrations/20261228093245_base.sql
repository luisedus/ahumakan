-- Ahumakan: clientes, pedidos, comentarios y avisos.
-- El registro es opcional: un pedido puede no tener cliente_id.
create schema if not exists privado;
revoke all on schema privado from public;

-- ---------- Tablas ----------
create table public.ajustes (
  id boolean primary key default true check (id),
  maximo_envio numeric not null default 0.20 check (maximo_envio > 0 and maximo_envio <= 1),
  descuento_envio numeric not null default 0.50 check (descuento_envio between 0 and 1),
  extra_registro numeric not null default 0.15 check (extra_registro between 0 and 1),
  descuento_grande numeric not null default 0.05 check (descuento_grande between 0 and 1),
  descuento_foraneo numeric not null default 0.70 check (descuento_foraneo between 0 and 1),
  compra_grande_kg numeric not null default 7,
  compras_por_mes int not null default 2,
  dias_aviso_antes int not null default 5,
  municipio text not null default 'Aguascalientes',
  lluvia boolean not null default false,
  festivo boolean not null default false,
  didi_minimo numeric, didi_base numeric, didi_por_km numeric
);
insert into public.ajustes default values;

create table public.productos (
  id text primary key,
  nombre text not null,
  presentacion text not null,
  kg numeric(6,2) not null check (kg >= 0),
  precio numeric(10,2) not null check (precio >= 0),
  disponible boolean not null default true
);
insert into public.productos (id, nombre, presentacion, kg, precio) values
  ('res-1','Res + Pollo','1 kg',1,60), ('res-05','Res + Pollo','500 g',0.5,35),
  ('pollo-1','Pollo + Omega','1 kg',1,60), ('pollo-05','Pollo + Omega','500 g',0.5,35),
  ('ternera-1','Ternera','1 kg',1,110), ('ternera-05','Ternera','500 g',0.5,60),
  ('equino-1','Equino + Omega','1 kg',1,95), ('equino-05','Equino + Omega','500 g',0.5,50),
  ('alto-1','Alto Rendimiento','1 kg',1,90), ('alto-05','Alto Rendimiento','500 g',0.5,50),
  ('pk10','Paquete 10 kg + ½','Res + Pollo',10.5,590), ('pk6','Paquete 6 kg + ½','Res + Pollo',6.5,370),
  ('aceite-250','Aceite de salmón','250 ml',0,180), ('aceite-500','Aceite de salmón','500 ml',0,350), ('aceite-1000','Aceite de salmón','1 litro',0,490);

create table public.clientes (
  id uuid primary key references auth.users (id) on delete cascade,
  correo text,
  nombre text check (char_length(nombre) <= 80),
  telefono text check (telefono ~ '^[0-9]{10}$'),
  direccion text check (char_length(direccion) <= 200),
  municipio text check (char_length(municipio) <= 60),
  avisar boolean not null default false,
  creado_en timestamptz not null default now()
);

create table public.perros (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null unique default auth.uid() references public.clientes (id) on delete cascade,
  nombre text check (char_length(nombre) <= 60),
  raza text check (char_length(raza) <= 80),
  peso numeric(5,2) check (peso > 0 and peso <= 150),
  etapa text check (char_length(etapa) <= 30),
  objetivo text check (char_length(objetivo) <= 30),
  gramos_dia int check (gramos_dia between 1 and 10000)
);

create table public.pedidos (
  id uuid primary key,
  folio text generated always as (upper(left(id::text, 6))) stored,
  cliente_id uuid references public.clientes (id) on delete set null,
  nombre text not null check (char_length(nombre) between 1 and 80),
  telefono text not null check (telefono ~ '^[0-9]{10}$'),
  direccion text check (char_length(direccion) <= 200),
  municipio text check (char_length(municipio) <= 60),
  entrega text not null check (entrega in ('punto', 'didi', 'activa')),
  km numeric(6,1) check (km > 0 and km <= 300),
  subtotal numeric(10,2) not null,
  descuento numeric(10,2) not null default 0 check (descuento >= 0),
  envio numeric(10,2) check (envio >= 0), -- null = falta que el dueño lo confirme
  total numeric(10,2) generated always as (subtotal - descuento + coalesce(envio, 0)) stored,
  kg numeric(8,2) not null,
  frecuente boolean not null default false,
  avisar boolean not null default false,
  gramos_dia int check (gramos_dia between 1 and 10000),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'confirmado', 'entregado', 'cancelado')),
  creado_en timestamptz not null default now()
);
create index on public.pedidos (cliente_id, creado_en desc);
create index on public.pedidos (telefono, creado_en desc);
create index on public.pedidos (creado_en desc);

create table public.pedido_productos (
  pedido_id uuid not null references public.pedidos (id) on delete cascade,
  producto_id text not null references public.productos (id),
  cantidad int not null check (cantidad between 1 and 100),
  precio numeric(10,2) not null,
  primary key (pedido_id, producto_id)
);
create index on public.pedido_productos (producto_id);

create table public.comentarios (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid default auth.uid() references public.clientes (id) on delete cascade,
  nombre text not null check (char_length(nombre) between 1 and 80),
  perro text check (char_length(perro) <= 80),
  estrellas int not null check (estrellas between 1 and 5),
  texto text not null check (char_length(texto) between 1 and 500),
  aprobado boolean not null default false,
  creado_en timestamptz not null default now()
);
create index on public.comentarios (cliente_id);

create table public.avisos (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null unique references public.pedidos (id) on delete cascade,
  tipo text not null default 'recordatorio' check (tipo in ('recordatorio', 'beneficio')),
  para_el date not null,
  enviado_en timestamptz
);
create index on public.avisos (para_el) where enviado_en is null;

create table privado.duenos (usuario_id uuid primary key references auth.users (id) on delete cascade);

-- ---------- Reglas del negocio ----------
create function privado.es_dueno() returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from privado.duenos where usuario_id = (select auth.uid())) $$;

create function privado.tarifa_activa(km numeric, lluvia boolean, festivo boolean) returns numeric
language sql immutable set search_path = '' as $$
  select case when km is null or km <= 0 then null else
    (case when km <= 1.5 then 35 when km <= 3 then 40 when km <= 5.5 then 50 when km <= 8 then 60
          when km <= 10 then 70 else 70 + ceil(km - 10) * 5 end)
    + (case when lluvia then 20 else 0 end) + (case when festivo then 20 else 0 end) end
$$;

-- 3 meses con 2 compras al mes, o con una compra grande cada 1 o 2 meses. Solo pedidos confirmados.
create function privado.es_frecuente(uid uuid, tel text) returns boolean
language sql stable security definer set search_path = '' as $$
  with a as (select * from public.ajustes),
  h as (
    select extract(epoch from now() - p.creado_en) / 86400 as dias, p.kg from public.pedidos p
    where p.estado in ('confirmado', 'entregado') and (p.cliente_id = uid or p.telefono = tel)
  ),
  g as (select h.dias from h, a where h.kg >= a.compra_grande_kg and h.dias < 90),
  huecos as (
    select d - lag(d) over (order by d) as hueco
    from (select dias as d from g union all select 0 union all select 90) x
  )
  select coalesce((select max(dias) from h), 0) >= 90 and (
    (select count(*) = 3 from generate_series(0, 2) i
      where (select count(*) from h where dias >= i * 30 and dias < (i + 1) * 30) >= (select compras_por_mes from a))
    or (exists (select 1 from g) and (select max(hueco) from huecos) <= 60)
  )
$$;

-- Cuánto paga de envío y cuánto se le descuenta de la compra.
create function privado.cotizar(entrega text, km numeric, muni text, subtotal numeric, kg numeric, registrado boolean, frecuente boolean,
  out envio numeric, out descuento numeric)
language plpgsql stable security definer set search_path = '' as $$
declare a public.ajustes; tarifa numeric; parte numeric;
begin
  select * into a from public.ajustes;
  if entrega = 'punto' then envio := 0;
  else
    if entrega = 'activa' then tarifa := privado.tarifa_activa(km, a.lluvia, a.festivo);
    elsif a.didi_base is not null and km > 0 then tarifa := ceil(greatest(coalesce(a.didi_minimo, 0), a.didi_base + coalesce(a.didi_por_km, 0) * km));
    end if;
    parte := a.descuento_envio;
    if registrado then parte := least(1, a.descuento_envio + a.extra_registro); end if;
    if frecuente then parte := greatest(parte, case when muni = a.municipio then 1 else a.descuento_foraneo end); end if;
    if tarifa is not null and subtotal >= ceil(tarifa / a.maximo_envio) then parte := 1; end if;
    envio := case when parte = 1 then 0 else round(tarifa * (1 - parte), 2) end;
  end if;
  descuento := case when registrado and kg >= a.compra_grande_kg and envio = 0 then round(subtotal * a.descuento_grande, 2) else 0 end;
end $$;

-- Única forma de crear un pedido desde la página. Los precios salen de la base, no del navegador.
create function public.crear_pedido(pedido jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  nuevo uuid := (pedido ->> 'id')::uuid;
  tel text := right(regexp_replace(coalesce(pedido ->> 'telefono', ''), '[^0-9]', '', 'g'), 10);
  km numeric := nullif(pedido ->> 'km', '')::numeric;
  muni text := pedido ->> 'municipio';
  entrega text := pedido ->> 'entrega';
  sub numeric; kilos numeric; lineas int; frec boolean; reg boolean; c record;
begin
  if nuevo is null then raise exception 'Falta el id del pedido'; end if;
  if jsonb_typeof(pedido -> 'productos') is distinct from 'object' then raise exception 'Pedido sin productos'; end if;
  if exists (select 1 from public.pedidos where id = nuevo) then return jsonb_build_object('repetido', true); end if;
  -- Freno a pedidos falsos en masa.
  if (select count(*) from public.pedidos where telefono = tel and creado_en > now() - interval '1 hour') >= 6
    or (select count(*) from public.pedidos where creado_en > now() - interval '1 hour') >= 120
  then raise exception 'Demasiados pedidos, intenta más tarde'; end if;

  reg := exists (select 1 from public.clientes where id = uid);
  if not reg then uid := null; end if;
  select sum(p.precio * x.value::int), sum(p.kg * x.value::int), count(*) into sub, kilos, lineas
    from jsonb_each_text(pedido -> 'productos') x join public.productos p on p.id = x.key and p.disponible
    where x.value::int between 1 and 100;
  if coalesce(lineas, 0) = 0 or lineas <> (select count(*) from jsonb_object_keys(pedido -> 'productos'))
  then raise exception 'Hay un producto que no está disponible'; end if;

  frec := privado.es_frecuente(uid, tel);
  select * into c from privado.cotizar(entrega, km, muni, sub, kilos, reg, frec);
  insert into public.pedidos (id, cliente_id, nombre, telefono, direccion, municipio, entrega, km, subtotal, descuento, envio, kg, frecuente, avisar, gramos_dia)
  values (nuevo, uid, trim(pedido ->> 'nombre'), tel,
    case when entrega = 'punto' then null else pedido ->> 'direccion' end, muni, entrega,
    case when entrega = 'punto' then null else km end, sub, c.descuento, c.envio, kilos, frec,
    coalesce((pedido ->> 'avisar')::boolean, false), nullif(pedido ->> 'gramos_dia', '')::int);
  insert into public.pedido_productos (pedido_id, producto_id, cantidad, precio)
    select nuevo, p.id, x.value::int, p.precio
    from jsonb_each_text(pedido -> 'productos') x join public.productos p on p.id = x.key;
  return jsonb_build_object('repetido', false);
end $$;

-- Al registrarse un correo se crea su ficha de cliente.
create function privado.nuevo_cliente() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.clientes (id, correo) values (new.id, new.email) on conflict (id) do nothing;
  return new;
end $$;
create trigger ahumakan_nuevo_cliente after insert on auth.users for each row execute function privado.nuevo_cliente();

-- Al confirmar un pedido se programa el recordatorio de recompra. Sin porción conocida se calculan 30 días.
create function privado.programar_aviso() returns trigger
language plpgsql security definer set search_path = '' as $$
declare antes int := (select dias_aviso_antes from public.ajustes); dias int;
begin
  if new.estado = 'cancelado' then
    delete from public.avisos where pedido_id = new.id and enviado_en is null;
  elsif new.estado = 'confirmado' and old.estado <> 'confirmado' and new.avisar and new.kg > 0 then
    delete from public.avisos a using public.pedidos p
      where a.pedido_id = p.id and p.telefono = new.telefono and p.id <> new.id and a.enviado_en is null;
    dias := coalesce(floor(new.kg * 1000 / new.gramos_dia)::int, 30);
    insert into public.avisos (pedido_id, para_el)
      values (new.id, (new.creado_en at time zone 'America/Mexico_City')::date + greatest(1, dias - antes))
      on conflict (pedido_id) do nothing;
  end if;
  return new;
end $$;
create trigger programar_aviso after update of estado on public.pedidos for each row execute function privado.programar_aviso();

-- ---------- Permisos ----------
alter table public.ajustes enable row level security;
alter table public.productos enable row level security;
alter table public.clientes enable row level security;
alter table public.perros enable row level security;
alter table public.pedidos enable row level security;
alter table public.pedido_productos enable row level security;
alter table public.comentarios enable row level security;
alter table public.avisos enable row level security;
alter table privado.duenos enable row level security;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema privado from public, anon, authenticated;
revoke all on function public.crear_pedido(jsonb) from public;
grant usage on schema privado to anon, authenticated;
grant execute on function privado.es_dueno() to anon, authenticated;
grant execute on function public.crear_pedido(jsonb) to anon, authenticated;

grant select on public.ajustes, public.productos to anon, authenticated;
grant update on public.ajustes to authenticated;
grant insert, update on public.productos to authenticated;
grant select on public.clientes, public.pedidos, public.pedido_productos to authenticated;
grant update (nombre, telefono, direccion, municipio, avisar) on public.clientes to authenticated;
grant select, insert, update, delete on public.perros to authenticated;
grant update (estado, envio, descuento, cliente_id) on public.pedidos to authenticated;
grant select (id, nombre, perro, estrellas, texto, aprobado, creado_en) on public.comentarios to anon, authenticated;
grant insert (nombre, perro, estrellas, texto) on public.comentarios to authenticated;
grant update (aprobado), delete on public.comentarios to authenticated;
grant select, update (enviado_en, para_el), delete on public.avisos to authenticated;

create policy "todos leen" on public.ajustes for select to anon, authenticated using (true);
create policy "dueño cambia" on public.ajustes for update to authenticated using ((select privado.es_dueno())) with check ((select privado.es_dueno()));
create policy "todos leen" on public.productos for select to anon, authenticated using (true);
create policy "dueño agrega" on public.productos for insert to authenticated with check ((select privado.es_dueno()));
create policy "dueño cambia" on public.productos for update to authenticated using ((select privado.es_dueno())) with check ((select privado.es_dueno()));
create policy "ve lo suyo" on public.clientes for select to authenticated using (id = (select auth.uid()) or (select privado.es_dueno()));
create policy "cambia lo suyo" on public.clientes for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "ve lo suyo" on public.perros for select to authenticated using (cliente_id = (select auth.uid()) or (select privado.es_dueno()));
create policy "agrega lo suyo" on public.perros for insert to authenticated with check (cliente_id = (select auth.uid()));
create policy "cambia lo suyo" on public.perros for update to authenticated using (cliente_id = (select auth.uid())) with check (cliente_id = (select auth.uid()));
create policy "borra lo suyo" on public.perros for delete to authenticated using (cliente_id = (select auth.uid()));
create policy "ve lo suyo" on public.pedidos for select to authenticated using (cliente_id = (select auth.uid()) or (select privado.es_dueno()));
create policy "dueño cambia" on public.pedidos for update to authenticated using ((select privado.es_dueno())) with check ((select privado.es_dueno()));
create policy "ve lo suyo" on public.pedido_productos for select to authenticated
  using (exists (select 1 from public.pedidos p where p.id = pedido_id)); -- aplica los permisos de pedidos
create policy "todos leen aprobados" on public.comentarios for select to anon, authenticated using (aprobado or (select privado.es_dueno()));
create policy "registrados opinan" on public.comentarios for insert to authenticated with check (cliente_id = (select auth.uid()) and not aprobado);
create policy "dueño aprueba" on public.comentarios for update to authenticated using ((select privado.es_dueno())) with check ((select privado.es_dueno()));
create policy "dueño borra" on public.comentarios for delete to authenticated using ((select privado.es_dueno()));
create policy "dueño ve" on public.avisos for select to authenticated using ((select privado.es_dueno()));
create policy "dueño cambia" on public.avisos for update to authenticated using ((select privado.es_dueno())) with check ((select privado.es_dueno()));
create policy "dueño borra" on public.avisos for delete to authenticated using ((select privado.es_dueno()));
