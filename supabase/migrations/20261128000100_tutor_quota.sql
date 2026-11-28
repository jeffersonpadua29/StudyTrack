create table public.tutor_daily_usage (
  user_id uuid references auth.users(id) on delete cascade,
  day date not null,
  requests integer not null,
  primary key (user_id, day)
);
alter table public.tutor_daily_usage enable row level security;
revoke all on public.tutor_daily_usage from anon, authenticated;

create function public.claim_tutor_request(student_id uuid)
returns boolean
language sql
security definer
set search_path = ''
as $$
  with claimed as (
    insert into public.tutor_daily_usage as usage (user_id, day, requests)
    values (student_id, (now() at time zone 'UTC')::date, 1)
    on conflict (user_id, day) do update
    set requests = usage.requests + 1
    where usage.requests < 15
    returning 1
  )
  select exists (select 1 from claimed);
$$;
revoke all on function public.claim_tutor_request(uuid) from public, anon, authenticated;
grant execute on function public.claim_tutor_request(uuid) to service_role;
