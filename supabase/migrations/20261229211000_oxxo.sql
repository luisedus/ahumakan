-- Depósito en OXXO, y cambio de forma de pago sin crear otro pedido.
alter table public.cobro
  add column oxxo_numero text constraint oxxo_numero_mal_escrito check (oxxo_numero ~ '^[0-9]{10,18}$'), -- tarjeta de débito o código de depósito
  add column oxxo_banco text check (char_length(oxxo_banco) between 2 and 60);
alter table public.pedidos drop constraint pedidos_metodo_pago_check;
alter table public.pedidos add constraint pedidos_metodo_pago_check check (metodo_pago in ('entrega', 'transferencia', 'oxxo'));

drop function public.acepta_transferencia();
drop function public.pagar_por_transferencia(uuid);

-- La página solo sabe qué formas de pago hay, no los datos.
create function public.formas_de_pago() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('transferencia', clabe is not null and titular is not null and banco is not null,
    'oxxo', oxxo_numero is not null and titular is not null and oxxo_banco is not null) from public.cobro
$$;

-- Guarda la forma de pago y entrega los datos solo a quien tiene el id secreto de un pedido reciente con total definido.
create function public.elegir_pago(pedido uuid, metodo text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p public.pedidos; c public.cobro;
begin
  if metodo is null or metodo not in ('entrega', 'transferencia', 'oxxo') then raise exception 'Forma de pago no válida'; end if;
  if metodo <> 'entrega' and not coalesce((public.formas_de_pago() ->> metodo)::boolean, false) then return null; end if;
  update public.pedidos set metodo_pago = metodo
    where id = pedido and estado in ('pendiente', 'confirmado') and envio is not null and pagado_en is null and creado_en > now() - interval '30 days'
    returning * into p;
  if p.id is null or metodo = 'entrega' then return null; end if;
  select * into c from public.cobro;
  return jsonb_build_object('metodo', metodo, 'numero', case metodo when 'oxxo' then c.oxxo_numero else c.clabe end,
    'banco', case metodo when 'oxxo' then c.oxxo_banco else c.banco end, 'titular', c.titular, 'total', p.total, 'folio', p.folio);
end $$;
revoke all on function public.formas_de_pago(), public.elegir_pago(uuid, text) from public;
grant execute on function public.formas_de_pago(), public.elegir_pago(uuid, text) to anon, authenticated;
