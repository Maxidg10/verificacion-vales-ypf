create or replace function public.operario_marcar_clave_actualizada()
returns void
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if auth.uid() is null then
    raise exception 'Debés iniciar sesión';
  end if;

  update public.operarios
  set debe_cambiar_clave = false
  where auth_user_id = auth.uid()
    and activo = true;

  if not found then
    raise exception 'Operario no autorizado';
  end if;
end;
$function$;

revoke all on function public.operario_marcar_clave_actualizada() from public, anon;
grant execute on function public.operario_marcar_clave_actualizada() to authenticated;
