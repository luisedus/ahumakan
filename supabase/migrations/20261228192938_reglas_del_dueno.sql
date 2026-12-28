-- Reglas del dueño (28 dic 2026): envío de $30 parejo, gratis desde 10 kg y compra mínima de $300 a domicilio.
alter table public.ajustes
  add column envio_fijo numeric not null default 30 check (envio_fijo >= 0),
  add column envio_gratis_kg numeric not null default 10 check (envio_gratis_kg > 0),
  add column compra_minima numeric not null default 300 check (compra_minima >= 0);

alter table public.pedidos drop constraint pedidos_entrega_check;
alter table public.pedidos add constraint pedidos_entrega_check check (entrega in ('punto', 'domicilio', 'didi', 'activa'));

insert into public.productos (id, nombre, presentacion, kg, precio) values
  ('pk10-pollo','Paquete 10 kg + ½','Pollo + Omega',10.5,590), ('pk10-mixto','Paquete 10 kg + ½','Mitad y mitad',10.5,590),
  ('pk6-pollo','Paquete 6 kg + ½','Pollo + Omega',6.5,370), ('pk6-mixto','Paquete 6 kg + ½','Mitad y mitad',6.5,370);

create or replace function privado.cotizar(entrega text, km numeric, muni text, subtotal numeric, kg numeric, registrado boolean, frecuente boolean,
  out envio numeric, out descuento numeric)
language plpgsql stable security definer set search_path = '' as $$
declare a public.ajustes;
begin
  select * into a from public.ajustes;
  if entrega = 'punto' then envio := 0;
  else
    if subtotal < a.compra_minima then raise exception 'La compra mínima a domicilio es de $%', a.compra_minima; end if;
    -- En otro municipio el dueño confirma el envío: queda en null.
    if muni = a.municipio then envio := case when kg >= a.envio_gratis_kg then 0 else a.envio_fijo end; end if;
  end if;
  descuento := case when registrado and kg >= a.envio_gratis_kg and envio = 0 then round(subtotal * a.descuento_grande, 2) else 0 end;
end $$;
