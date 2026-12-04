create table public.studytrack_deleted_accounts (
  project_id text not null,
  user_id text not null,
  primary key (project_id, user_id)
);

alter table public.studytrack_deleted_accounts enable row level security;
revoke all on public.studytrack_deleted_accounts from public, anon, authenticated;
grant select on public.studytrack_deleted_accounts to service_role;

create function public.studytrack_account_write_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  account_id text := to_jsonb(new)->>tg_argv[0];
begin
  perform pg_advisory_xact_lock(hashtextextended(jsonb_build_array(new.project_id, account_id)::text, 0));
  if exists (select 1 from public.studytrack_deleted_accounts
      where project_id = new.project_id and user_id = account_id) then
    raise exception 'This StudyTrack account has been closed.';
  end if;
  return new;
end;
$$;

revoke execute on function public.studytrack_account_write_guard() from public, anon, authenticated;

create trigger prevent_deleted_workspace_writes before insert
  on public.firebase_student_workspaces for each row
  execute function public.studytrack_account_write_guard('user_id');

create trigger prevent_deleted_class_owners before insert
  on public.class_groups for each row
  execute function public.studytrack_account_write_guard('owner_id');

create trigger prevent_deleted_tutor_usage before insert
  on public.firebase_tutor_daily_usage for each row
  execute function public.studytrack_account_write_guard('user_id');

alter function public.studytrack_classes(text, text, text, jsonb)
  rename to studytrack_classes_before_account_deletion;
revoke all on function public.studytrack_classes_before_account_deletion(text, text, text, jsonb)
  from public, anon, authenticated, service_role;

create function public.studytrack_classes(p_project text, p_student text, p_action text, p_args jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(jsonb_build_array(p_project, p_student)::text, 0));
  if exists (select 1 from public.studytrack_deleted_accounts
      where project_id = p_project and user_id = p_student) then
    raise exception 'This StudyTrack account has been closed.';
  end if;
  return public.studytrack_classes_before_account_deletion(p_project, p_student, p_action, p_args);
end;
$$;

revoke execute on function public.studytrack_classes(text, text, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.studytrack_classes(text, text, text, jsonb) to service_role;

create function public.studytrack_delete_account(account_project text, account_id text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(jsonb_build_array(account_project, account_id)::text, 0));

  perform 1 from public.class_groups
    where project_id = account_project and owner_id = account_id for update;
  if exists (select 1 from public.class_groups
      where project_id = account_project and owner_id = account_id and archived_at is null) then
    return false;
  end if;

  insert into public.studytrack_deleted_accounts (project_id, user_id)
  values (account_project, account_id) on conflict do nothing;

  delete from public.class_groups where project_id = account_project and owner_id = account_id;
  delete from public.class_posts p using public.class_groups c
    where p.class_id = c.id and c.project_id = account_project and p.author_id = account_id;
  delete from public.class_join_requests r using public.class_groups c
    where r.class_id = c.id and c.project_id = account_project and r.student_id = account_id;
  delete from public.class_group_members m using public.class_groups c
    where m.class_id = c.id and c.project_id = account_project and m.student_id = account_id;
  delete from public.firebase_tutor_daily_usage where project_id = account_project and user_id = account_id;
  delete from public.study_email_verification where project_id = account_project and user_id = account_id;
  delete from public.firebase_student_workspaces where project_id = account_project and user_id = account_id;
  return true;
end;
$$;

revoke execute on function public.studytrack_delete_account(text, text) from public, anon, authenticated;
grant execute on function public.studytrack_delete_account(text, text) to service_role;
