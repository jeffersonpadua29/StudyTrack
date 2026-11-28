create table public.firebase_student_workspaces (
  project_id text not null,
  user_id text not null,
  revision uuid not null default gen_random_uuid(),
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 5000000),
  primary key (project_id, user_id)
);

create table public.firebase_tutor_daily_usage (
  project_id text not null,
  user_id text not null,
  day date not null,
  requests integer not null,
  primary key (project_id, user_id, day)
);

alter table public.firebase_student_workspaces enable row level security;
alter table public.firebase_tutor_daily_usage enable row level security;
revoke all on public.firebase_student_workspaces, public.firebase_tutor_daily_usage from public, anon, authenticated;
grant select, insert, update on public.firebase_student_workspaces to service_role;

create function public.claim_firebase_tutor_request(firebase_project text, student_id text)
returns boolean
language sql
security definer
set search_path = ''
as $$
  with claimed as (
    insert into public.firebase_tutor_daily_usage as usage (project_id, user_id, day, requests)
    values (firebase_project, student_id, (now() at time zone 'UTC')::date, 1)
    on conflict (project_id, user_id, day) do update
    set requests = usage.requests + 1
    where usage.requests < 15
    returning 1
  )
  select exists (select 1 from claimed);
$$;

revoke all on function public.claim_firebase_tutor_request(text, text) from public, anon, authenticated;
grant execute on function public.claim_firebase_tutor_request(text, text) to service_role;
