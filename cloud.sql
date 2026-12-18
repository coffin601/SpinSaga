begin;
create table if not exists public.saga_saves (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null check(jsonb_typeof(state)='object' and octet_length(state::text)<=2097152),
  revision bigint not null check(revision>0)
);
alter table public.saga_saves enable row level security;
revoke all on public.saga_saves from public,anon,authenticated;
grant select,insert,update(state,revision) on public.saga_saves to authenticated;
drop policy if exists personal_save on public.saga_saves;
create policy personal_save on public.saga_saves for all to authenticated
  using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
commit;
