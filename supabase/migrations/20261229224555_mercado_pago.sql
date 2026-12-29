-- Pago con Mercado Pago: el pedido se confirma solo cuando Mercado Pago avisa que el dinero llegó.
alter table public.ajustes add column mercado_pago boolean not null default false; -- se enciende cuando estén las claves
alter table public.perros add column meses int check (meses between 2 and 18);
alter table public.pedidos drop constraint pedidos_metodo_pago_check;
alter table public.pedidos add constraint pedidos_metodo_pago_check check (metodo_pago in ('entrega', 'transferencia', 'mercadopago'));
alter table public.pedidos
  add column pago_estado text,        -- último estado que reportó Mercado Pago, o 'incompleto'
  add column mp_pago_id text unique,  -- pago con el que quedó pagado
  add column mp_enlace text,
  add column mp_total numeric(10,2);

-- Regresa a pagar al recibir, si aún no se paga.
create function public.pagar_al_recibir(pedido uuid) returns void
language sql security definer set search_path = '' as $$
  update public.pedidos set metodo_pago = 'entrega' where id = pedido and estado = 'pendiente' and pagado_en is null
$$;

-- Lo que ve el cliente al volver de pagar. Solo con el id secreto de su pedido.
create function public.estado_pedido(pedido uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('folio', folio, 'estado', estado, 'pagado', pagado_en is not null, 'pago_estado', pago_estado, 'total', total,
    'entrega', entrega, 'dia', entrega_dia, 'hora', to_char(entrega_hora, 'HH24:MI'))
  from public.pedidos where id = pedido and creado_en > now() - interval '30 days'
$$;

-- Solo la llama la función del servidor, con datos consultados directo a Mercado Pago. Se puede repetir sin efecto doble.
create function public.registrar_pago(pedido uuid, pago text, estado_mp text, monto numeric) returns text
language plpgsql security definer set search_path = '' as $$
declare p public.pedidos;
begin
  select * into p from public.pedidos where id = pedido for update;
  if p.id is null then return 'sin pedido'; end if;
  if estado_mp = 'approved' then
    if p.mp_pago_id = pago and p.pagado_en is not null then return 'ya registrado'; end if;
    if p.pagado_en is not null then
      update public.pedidos set pago_estado = 'pago doble' where id = pedido;
      return 'pago doble';
    end if;
    if monto < p.total then
      update public.pedidos set pago_estado = 'incompleto' where id = pedido;
      return 'incompleto';
    end if;
    update public.pedidos set pagado_en = now(), mp_pago_id = pago, metodo_pago = 'mercadopago', pago_estado = estado_mp,
      estado = case when estado = 'pendiente' then 'confirmado' else estado end where id = pedido;
    return 'pagado';
  elsif p.mp_pago_id = pago and estado_mp in ('refunded', 'charged_back', 'cancelled') then
    update public.pedidos set pagado_en = null, pago_estado = estado_mp where id = pedido;
    return 'devuelto';
  elsif p.pagado_en is null then
    update public.pedidos set pago_estado = estado_mp where id = pedido;
  end if;
  return estado_mp;
end $$;
revoke all on function public.pagar_al_recibir(uuid), public.estado_pedido(uuid), public.registrar_pago(uuid, text, text, numeric) from public, anon, authenticated;
grant execute on function public.pagar_al_recibir(uuid), public.estado_pedido(uuid) to anon, authenticated;
grant execute on function public.registrar_pago(uuid, text, text, numeric) to service_role;
