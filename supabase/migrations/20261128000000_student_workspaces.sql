create table public.student_workspaces (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision uuid not null default gen_random_uuid(),
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 5000000)
);

alter table public.student_workspaces enable row level security;
revoke all on public.student_workspaces from anon, authenticated;
grant select, insert, update, delete on public.student_workspaces to authenticated;

create policy "Students manage their own workspace"
on public.student_workspaces for all to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);
