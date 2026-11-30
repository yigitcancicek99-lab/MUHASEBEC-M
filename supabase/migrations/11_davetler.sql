-- Patron ve mali müşavir için tek kullanımlık davet linkleri.
-- Linkin kendisi saklanmaz; sadece SHA-256 özeti tutulur.
create table public.invites (
  id uuid primary key default gen_random_uuid(),
  firm_id uuid not null references public.firms(id) on delete cascade,
  role text not null check (role in ('patron', 'musavir')),
  token_hash text not null unique,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  used_at timestamptz,
  used_by uuid references auth.users(id),
  revoked_at timestamptz
);
create index invites_firm_idx on public.invites (firm_id);
alter table public.invites enable row level security;

create policy invites_select on public.invites for select to authenticated
  using ((select private.is_admin()) or (select private.can_manage(firm_id)));
-- Ekleme/güncelleme yalnızca aşağıdaki fonksiyon ve sunucu tarafı (edge function) üzerinden.

create or replace function public.create_invite(fid uuid, r text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  t text;
begin
  if (select auth.uid()) is null then
    raise exception 'Giriş gerekli';
  end if;
  if r not in ('patron', 'musavir') then
    raise exception 'Geçersiz rol';
  end if;
  -- Patron davetini yalnızca yönetici, müşavir davetini yönetici veya firmanın patronu oluşturur.
  if not coalesce(private.is_admin(), false)
     and not (r = 'musavir' and coalesce(private.can_manage(fid), false)) then
    raise exception 'Yetki yok';
  end if;
  if not exists (select 1 from public.firms where id = fid) then
    raise exception 'Firma bulunamadı';
  end if;

  -- Aynı firma ve rol için kullanılmamış eski linkleri iptal et: her an tek geçerli link.
  update public.invites set revoked_at = now()
   where firm_id = fid and role = r and used_at is null and revoked_at is null;

  t := encode(extensions.gen_random_bytes(18), 'hex');
  insert into public.invites (firm_id, role, token_hash, created_by)
  values (fid, r, encode(extensions.digest(t, 'sha256'), 'hex'), (select auth.uid()));
  return t;
end;
$$;

revoke all on function public.create_invite(uuid, text) from public, anon;
grant execute on function public.create_invite(uuid, text) to authenticated;
