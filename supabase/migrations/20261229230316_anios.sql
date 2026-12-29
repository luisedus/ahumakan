-- Edad en años de los perros adultos, opcional.
alter table public.perros add column anios int check (anios between 1 and 25);
