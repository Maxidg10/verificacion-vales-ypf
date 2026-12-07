-- Los playeros pueden registrar vales nuevos con el número y los datos de carga.
-- Los campos descriptivos quedan vacíos hasta que Bases y Soluciones los complete.
alter table public.vales
  alter column tipo_combustible drop not null,
  alter column litros_autorizados drop not null,
  alter column patente drop not null,
  alter column vehiculo drop not null,
  alter column conductor drop not null;
