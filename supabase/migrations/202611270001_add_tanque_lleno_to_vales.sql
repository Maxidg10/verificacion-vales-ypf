alter table public.vales
  add column if not exists tanque_lleno boolean not null default false;

alter table public.vales
  alter column litros_autorizados drop not null;
