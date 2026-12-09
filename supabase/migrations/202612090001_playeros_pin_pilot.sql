create table if not exists public.playeros_pin_access (
  auth_user_id uuid primary key references auth.users(id) on delete cascade,
  configured boolean not null default false,
  setup_token uuid,
  setup_started_at timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.playeros_pin_access enable row level security;
revoke all on table public.playeros_pin_access from public, anon, authenticated;
grant select, insert, update, delete on table public.playeros_pin_access to service_role;

create or replace function public.claim_playeros_pin_setup(
  p_auth_user_id uuid,
  p_setup_token uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := clock_timestamp();
  v_claimed boolean := false;
begin
  insert into public.playeros_pin_access (
    auth_user_id,
    configured,
    setup_token,
    setup_started_at,
    updated_at
  ) values (
    p_auth_user_id,
    false,
    p_setup_token,
    v_now,
    v_now
  )
  on conflict (auth_user_id) do update
    set setup_token = excluded.setup_token,
        setup_started_at = excluded.setup_started_at,
        updated_at = excluded.updated_at
    where public.playeros_pin_access.configured = false
      and (
        public.playeros_pin_access.setup_token is null
        or public.playeros_pin_access.setup_started_at < v_now - interval '5 minutes'
      )
  returning true into v_claimed;

  return coalesce(v_claimed, false);
end;
$$;

revoke all on function public.claim_playeros_pin_setup(uuid, uuid) from public, anon, authenticated;
grant execute on function public.claim_playeros_pin_setup(uuid, uuid) to service_role;

create table if not exists public.playeros_pin_login_limits (
  key_hash text primary key check (key_hash ~ '^[0-9a-f]{64}$'),
  attempts integer not null default 0 check (attempts >= 0),
  window_started_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.playeros_pin_login_limits enable row level security;
revoke all on table public.playeros_pin_login_limits from public, anon, authenticated;
grant select, insert, update, delete on table public.playeros_pin_login_limits to service_role;

create or replace function public.reserve_playeros_pin_attempt(
  p_account_key text,
  p_ip_key text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_key text;
  v_attempts integer;
  v_window_started_at timestamptz;
  v_now timestamptz := clock_timestamp();
  v_allowed boolean := true;
begin
  if p_account_key !~ '^[0-9a-f]{64}$'
    or p_ip_key !~ '^[0-9a-f]{64}$'
    or p_account_key = p_ip_key then
    return false;
  end if;

  foreach v_key in array array[p_account_key, p_ip_key] loop
    insert into public.playeros_pin_login_limits (
      key_hash,
      attempts,
      window_started_at,
      updated_at
    ) values (
      v_key,
      1,
      v_now,
      v_now
    )
    on conflict (key_hash) do update
      set attempts = case
            when public.playeros_pin_login_limits.window_started_at <= v_now - interval '15 minutes' then 1
            else public.playeros_pin_login_limits.attempts + 1
          end,
          window_started_at = case
            when public.playeros_pin_login_limits.window_started_at <= v_now - interval '15 minutes' then v_now
            else public.playeros_pin_login_limits.window_started_at
          end,
          updated_at = v_now
    returning attempts, window_started_at
      into v_attempts, v_window_started_at;

    if v_attempts > 5 and v_window_started_at > v_now - interval '15 minutes' then
      v_allowed := false;
    end if;
  end loop;

  return v_allowed;
end;
$$;

revoke all on function public.reserve_playeros_pin_attempt(text, text) from public, anon, authenticated;
grant execute on function public.reserve_playeros_pin_attempt(text, text) to service_role;

create or replace function public.clear_playeros_pin_attempts(
  p_account_key text,
  p_ip_key text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_account_key !~ '^[0-9a-f]{64}$'
    or p_ip_key !~ '^[0-9a-f]{64}$'
    or p_account_key = p_ip_key then
    return;
  end if;

  delete from public.playeros_pin_login_limits
  where key_hash in (p_account_key, p_ip_key);
end;
$$;

revoke all on function public.clear_playeros_pin_attempts(text, text) from public, anon, authenticated;
grant execute on function public.clear_playeros_pin_attempts(text, text) to service_role;
