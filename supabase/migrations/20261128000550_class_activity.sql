alter function public.studytrack_classes(text,text,text,jsonb) rename to studytrack_classes_workspace;
revoke all on function public.studytrack_classes_workspace(text,text,text,jsonb) from public, anon, authenticated, service_role;

create function public.studytrack_classes(p_project text, p_student text, p_action text, p_args jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  result jsonb;
  roster jsonb;
begin
  if p_project is null or p_student is null or p_student = '' then
    raise exception 'Sign in to access classes.';
  end if;

  if p_action = 'inbox' then
    return coalesce((
      select jsonb_agg(notice order by created_at desc, notice->>'id')
      from (
        select x.created_at, jsonb_build_object(
          'id', 'activity:announcement:' || x.id, 'kind', 'Announcement',
          'title', x.title, 'body', g.name,
          'to', '/classes/' || g.id || '/announcements', 'read', false
        ) as notice
        from public.class_group_members m
        join public.class_groups g on g.id = m.class_id
        join public.class_posts x on x.class_id = g.id
        where m.student_id = p_student and g.project_id = p_project
          and g.archived_at is null and x.kind = 'announcement'
          and x.author_id <> p_student and x.created_at >= now() - interval '30 days'
        union all
        select r.created_at, jsonb_build_object(
          'id', 'activity:membership:' || r.id || ':' || r.status,
          'kind', 'Membership',
          'title', case r.status when 'pending' then 'New join request'
            when 'approved' then 'Join request approved' else 'Join request declined' end,
          'body', g.name,
          'to', case r.status when 'pending' then '/classes/' || g.id || '/members'
            when 'approved' then '/classes/' || g.id else '/classes' end,
          'read', false
        )
        from public.class_join_requests r
        join public.class_groups g on g.id = r.class_id
        where g.project_id = p_project and g.archived_at is null
          and ((g.owner_id = p_student and r.status = 'pending')
            or (r.student_id = p_student and r.status <> 'pending'))
        order by created_at desc
        limit 50
      ) recent
    ), '[]'::jsonb);
  end if;

  result := public.studytrack_classes_workspace(p_project, p_student, p_action, p_args);
  if p_action <> 'detail' then return result; end if;
  select coalesce(jsonb_agg(member || jsonb_build_object(
    'avatar', coalesce(w.data#>>'{profile,avatar}', ''),
    'you', member->>'id' = p_student
  ) order by position), '[]'::jsonb)
    into roster
  from jsonb_array_elements(result->'members') with ordinality as members(member, position)
  left join public.firebase_student_workspaces w
    on w.project_id = p_project and w.user_id = member->>'id';
  return result || jsonb_build_object('members', roster);
end;
$$;

revoke all on function public.studytrack_classes(text,text,text,jsonb) from public, anon, authenticated;
grant execute on function public.studytrack_classes(text,text,text,jsonb) to service_role;
