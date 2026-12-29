-- Envío de $50 a Jesús María y pago por transferencia.
alter table public.ajustes add column envio_municipios jsonb not null default '{"Jesús María": 50}';

create or replace function privado.cotizar(entrega text, km numeric, muni text, subtotal numeric, kg numeric, registrado boolean, frecuente boolean,
  out envio numeric, out descuento numeric)
language plpgsql stable security definer set search_path = '' as $$
declare a public.ajustes;
begin
  select * into a from public.ajustes;
  if entrega = 'punto' then envio := 0;
  else
    if subtotal < a.compra_minima then raise exception 'La compra mínima a domicilio es de $%', a.compra_minima; end if;
    -- Municipio sin precio en la lista: el dueño confirma el envío y queda en null.
    envio := case when muni = a.municipio then a.envio_fijo else (a.envio_municipios ->> muni)::numeric end;
    if envio is not null and kg >= a.envio_gratis_kg then envio := 0; end if;
  end if;
  descuento := case when registrado and kg >= a.envio_gratis_kg and envio = 0 then round(subtotal * a.descuento_grande, 2) else 0 end;
end $$;

-- El dígito 18 de una CLABE se calcula con los otros 17: así se detecta un número mal copiado.
create function privado.clabe_valida(c text) returns boolean language sql immutable set search_path = '' as $$
  select c ~ '^[0-9]{18}$' and
    (10 - (select sum((substr(c, i, 1)::int * (array[3,7,1])[(i - 1) % 3 + 1]) % 10) from generate_series(1, 17) i) % 10) % 10 = right(c, 1)::int
$$;

create table public.cobro (
  id boolean primary key default true check (id),
  clabe text constraint clabe_mal_escrita check (privado.clabe_valida(clabe)),
  titular text check (char_length(titular) between 3 and 120),
  banco text check (char_length(banco) between 2 and 60)
);
insert into public.cobro default values;
alter table public.cobro enable row level security;
revoke all on public.cobro from anon, authenticated;
grant select on public.cobro to authenticated;
create policy "dueño ve" on public.cobro for select to authenticated using ((select privado.es_dueno()));

alter table public.pedidos
  add column metodo_pago text not null default 'entrega' check (metodo_pago in ('entrega', 'transferencia')),
  add column pagado_en timestamptz;
grant update (pagado_en, metodo_pago) on public.pedidos to authenticated;

-- La página solo sabe si se puede pagar por transferencia, no los datos.
create function public.acepta_transferencia() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.cobro where clabe is not null and titular is not null and banco is not null)
$$;

-- Los datos se entregan únicamente a quien tiene el id secreto de un pedido reciente con total definido.
create function public.pagar_por_transferencia(pedido uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p public.pedidos; c public.cobro;
begin
  select * into c from public.cobro;
  if c.clabe is null or c.titular is null or c.banco is null then return null; end if;
  update public.pedidos set metodo_pago = 'transferencia'
    where id = pedido and estado in ('pendiente', 'confirmado') and envio is not null and pagado_en is null and creado_en > now() - interval '30 days'
    returning * into p;
  if p.id is null then return null; end if;
  return jsonb_build_object('clabe', c.clabe, 'titular', c.titular, 'banco', c.banco, 'total', p.total, 'folio', p.folio);
end $$;
revoke all on function privado.clabe_valida(text) from public, anon, authenticated;
revoke all on function public.acepta_transferencia(), public.pagar_por_transferencia(uuid) from public;
grant execute on function public.acepta_transferencia(), public.pagar_por_transferencia(uuid) to anon, authenticated;
