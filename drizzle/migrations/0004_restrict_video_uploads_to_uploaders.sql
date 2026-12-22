create type public.app_role as enum ('uploader');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);

grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;

alter table public.user_roles enable row level security;

create policy "Users view own roles" on public.user_roles
  for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = _user_id and role = _role
  )
$$;

revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

insert into public.user_roles (user_id, role)
select id, 'uploader'::public.app_role from public.profiles where username = 'geo';

alter policy "Users upload own videos" on public.videos
  with check (
    user_id = (select auth.uid())
    and storage_path like ((select auth.uid())::text || '/%')
    and (select public.has_role((select auth.uid()), 'uploader'::public.app_role))
  );

alter policy "Users upload to own media folder" on storage.objects
  with check (
    (storage.foldername(name))[1] = (select auth.uid())::text
    and (
      bucket_id = 'avatars'
      or (
        bucket_id = 'videos'
        and (select public.has_role((select auth.uid()), 'uploader'::public.app_role))
      )
    )
  );