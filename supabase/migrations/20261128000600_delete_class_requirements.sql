alter function public.studytrack_classes(text, text, text, jsonb)
  rename to studytrack_classes_activity;

revoke all on function public.studytrack_classes_activity(text, text, text, jsonb)
  from public, anon, authenticated, service_role;

create function public.studytrack_classes(
  p_project text, p_student text, p_action text, p_args jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_class uuid;
  target_requirement uuid;
begin
  if p_action is distinct from 'deleteRequirement' then
    return public.studytrack_classes_activity(p_project, p_student, p_action, p_args);
  end if;

  if p_project is null or nullif(p_student, '') is null then
    raise exception 'Sign in to access classes.';
  end if;

  target_class := (p_args->>'classId')::uuid;
  target_requirement := (p_args->>'requirementId')::uuid;
  if target_class is null or target_requirement is null then
    raise exception 'Choose a class task to delete.';
  end if;

  perform 1
    from public.class_groups g
    join public.class_group_members m on m.class_id = g.id
    where g.id = target_class
      and g.project_id = p_project
      and g.archived_at is null
      and m.student_id = p_student
      and m.role in ('Owner', 'Moderator')
    for share of g, m;

  if not found then
    raise exception 'Only class admins and moderators can delete class tasks.';
  end if;

  delete from public.class_requirements
    where class_id = target_class and id = target_requirement;

  if not found then
    raise exception 'This task is no longer in this class.';
  end if;

  return jsonb_build_object('deleted', true);
end;
$$;

revoke all on function public.studytrack_classes(text, text, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.studytrack_classes(text, text, text, jsonb)
  to service_role;
