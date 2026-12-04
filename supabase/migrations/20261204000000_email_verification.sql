create table public.study_email_verification (
  project_id text not null,
  email text not null,
  user_id text not null,
  code_hash text not null,
  sent_at timestamptz not null,
  window_start timestamptz not null,
  sends integer not null,
  attempts integer not null default 0,
  consumed boolean not null default false,
  primary key (project_id, email)
);

alter table public.study_email_verification enable row level security;
revoke all on public.study_email_verification from anon, authenticated;

create function public.study_email_code(
  account_project text, account_email text, account_id text,
  supplied_hash text, issue boolean
) returns boolean
language plpgsql
set search_path = ''
as $$
declare
  verified boolean;
  current_time_stamp timestamptz := now();
begin
  if issue then
    insert into public.study_email_verification as v
      (project_id, email, user_id, code_hash, sent_at, window_start, sends)
    values (account_project, account_email, account_id, supplied_hash,
      current_time_stamp, current_time_stamp, 1)
    on conflict (project_id, email) do update set
      user_id = excluded.user_id,
      code_hash = excluded.code_hash,
      sent_at = excluded.sent_at,
      window_start = case when v.window_start <= current_time_stamp - interval '1 day'
        then current_time_stamp else v.window_start end,
      sends = case when v.window_start <= current_time_stamp - interval '1 day'
        then 1 else v.sends + 1 end,
      attempts = 0,
      consumed = false
    where v.sent_at <= current_time_stamp - interval '1 minute'
      and (v.sends < 5 or v.window_start <= current_time_stamp - interval '1 day');
    return found;
  end if;

  update public.study_email_verification v
  set attempts = attempts + 1,
      consumed = (v.code_hash = supplied_hash)
  where v.project_id = account_project and v.email = account_email
    and v.user_id = account_id and not v.consumed and v.attempts < 5
    and v.sent_at > current_time_stamp - interval '10 minutes'
  returning consumed into verified;
  return coalesce(verified, false);
end;
$$;

revoke execute on function public.study_email_code(text, text, text, text, boolean)
  from public, anon, authenticated;
grant execute on function public.study_email_code(text, text, text, text, boolean)
  to service_role;
