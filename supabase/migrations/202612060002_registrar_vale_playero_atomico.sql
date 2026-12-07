create or replace function public.registrar_vale_playero(
  p_numero_vale text,
  p_playero text
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_numero text := upper(btrim(p_numero_vale));
  v_cantidad integer;
  v_estado text;
  v_playero text;
  v_fecha_carga timestamptz;
  v_ahora timestamptz := now();
begin
  if v_numero is null or v_numero = '' then
    raise exception 'Ingresá un número de vale.';
  end if;

  if p_playero is null or btrim(p_playero) = '' then
    raise exception 'No se pudo identificar al playero.';
  end if;

  -- Serializa intentos simultáneos para el mismo número.
  perform pg_advisory_xact_lock(hashtext(v_numero));

  select count(*) into v_cantidad
  from public.vales
  where upper(btrim(numero_vale::text)) = v_numero;

  if v_cantidad > 1 then
    return jsonb_build_object(
      'exito', false,
      'mensaje', 'Este número aparece repetido en la base. Administración debe revisar los registros.'
    );
  end if;

  if v_cantidad = 1 then
    select estado, playero, fecha_carga
      into v_estado, v_playero, v_fecha_carga
    from public.vales
    where upper(btrim(numero_vale::text)) = v_numero
    for update;

    if lower(coalesce(btrim(v_estado), '')) = 'utilizado'
      or v_fecha_carga is not null
      or nullif(btrim(v_playero), '') is not null then
      return jsonb_build_object(
        'exito', false,
        'mensaje', 'Este vale ya fue utilizado.'
      );
    end if;

    update public.vales
    set estado = 'utilizado', playero = btrim(p_playero), fecha_carga = v_ahora
    where upper(btrim(numero_vale::text)) = v_numero;
  else
    insert into public.vales (numero_vale, estado, playero, fecha_emision, fecha_carga)
    values (v_numero, 'utilizado', btrim(p_playero), v_ahora, v_ahora);
  end if;

  return jsonb_build_object(
    'exito', true,
    'numero_vale', v_numero,
    'playero', btrim(p_playero),
    'fecha_carga', v_ahora
  );
end;
$function$;

revoke all on function public.registrar_vale_playero(text, text) from public, anon, authenticated;
grant execute on function public.registrar_vale_playero(text, text) to service_role;
