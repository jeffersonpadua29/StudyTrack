alter table public.class_groups add column archived_at timestamptz;

create table public.class_posts (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.class_groups(id) on delete cascade,
  author_id text not null,
  kind text not null check (kind in ('note','announcement')),
  title text not null check (length(title) between 1 and 120),
  body text not null check (length(body) between 1 and 4000),
  topic text not null default '' check (length(topic) <= 100),
  link text not null default '' check (length(link) <= 500 and (link = '' or link ~* '^https?://[^[:space:]]+$')),
  pinned boolean not null default false,
  created_at timestamptz not null default now()
);
create index class_posts_by_class on public.class_posts(class_id, kind, created_at desc);
alter table public.class_posts enable row level security;
revoke all on public.class_posts from public, anon, authenticated;

alter function public.studytrack_classes(text,text,text,jsonb) rename to studytrack_classes_core;
revoke all on function public.studytrack_classes_core(text,text,text,jsonb) from public, anon, authenticated, service_role;

create function public.studytrack_classes(p_project text, p_student text, p_action text, p_args jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  c public.class_groups%rowtype;
  role_name text;
  result jsonb;
  post_kind text := p_args->>'kind';
  title_text text := btrim(coalesce(p_args->>'title', ''));
  body_text text := btrim(coalesce(p_args->>'body', ''));
  topic_text text := btrim(coalesce(p_args->>'topic', ''));
  link_text text := btrim(coalesce(p_args->>'link', ''));
  post_id uuid;
begin
  if p_project is null or p_student is null or p_student = '' then
    raise exception 'Sign in to access classes.';
  end if;

  if p_action = 'list' then
    result := public.studytrack_classes_core(p_project, p_student, p_action, p_args);
    return jsonb_build_object(
      'classes', coalesce((select jsonb_agg(item order by ord)
        from jsonb_array_elements(result->'classes') with ordinality as listed(item, ord)
        join public.class_groups g on g.id = (item->>'id')::uuid where g.archived_at is null), '[]'::jsonb),
      'requests', coalesce((select jsonb_agg(item order by ord)
        from jsonb_array_elements(result->'requests') with ordinality as listed(item, ord)
        join public.class_join_requests r on r.id = (item->>'id')::uuid
        join public.class_groups g on g.id = r.class_id where g.archived_at is null), '[]'::jsonb),
      'archived', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name) order by g.archived_at desc)
        from public.class_groups g where g.project_id = p_project and g.owner_id = p_student and g.archived_at is not null), '[]'::jsonb)
    );
  elsif p_action = 'myWork' then
    return coalesce((select jsonb_agg(jsonb_build_object(
      'id', t.id, 'classId', g.id, 'className', g.name, 'title', t.title, 'description', t.description,
      'due', t.due, 'kind', t.kind, 'status', coalesce(p.status, 'Pending'),
      'priority', t.priority
    ) order by t.due, t.id)
    from public.class_group_members m
    join public.class_groups g on g.id = m.class_id
    join public.class_requirements t on t.class_id = g.id
    left join public.class_requirement_progress p on p.requirement_id = t.id and p.student_id = p_student
    where g.project_id = p_project and g.archived_at is null and m.student_id = p_student), '[]'::jsonb);
  elsif p_action = 'create' then
    return public.studytrack_classes_core(p_project, p_student, p_action, p_args);
  elsif p_action = 'join' then
    select * into c from public.class_groups where project_id = p_project
      and invite_code = upper(btrim(p_args->>'code')) for share;
    if not found or c.archived_at is not null then raise exception 'That invitation code does not match an active class.'; end if;
    return public.studytrack_classes_core(p_project, p_student, p_action, p_args);
  end if;

  if p_action in ('archive','restore') then
    select * into c from public.class_groups where id = (p_args->>'classId')::uuid and project_id = p_project for no key update;
  else
    select * into c from public.class_groups where id = (p_args->>'classId')::uuid and project_id = p_project for share;
  end if;
  select m.role into role_name from public.class_group_members m where m.class_id = c.id and m.student_id = p_student;
  if role_name is null then raise exception 'This class is only available to approved members.'; end if;
  if p_action in ('archive','restore') then
    if c.owner_id <> p_student or role_name <> 'Owner' then raise exception 'Only the class admin can delete or restore this class.'; end if;
    if p_action = 'archive' and p_args->>'name' is distinct from c.name then raise exception 'Type the exact class name to confirm.'; end if;
    update public.class_groups set archived_at = case when p_action = 'archive' then coalesce(c.archived_at,now()) end where id = c.id;
    return jsonb_build_object('ok',true);
  end if;
  if c.archived_at is not null then raise exception 'This class has been deleted.'; end if;

  if p_action = 'detail' then
    result := public.studytrack_classes_core(p_project, p_student, p_action, p_args);
    return result || jsonb_build_object(
      'requirements', coalesce((select jsonb_agg(item || jsonb_build_object('priority', t.priority) order by ord)
        from jsonb_array_elements(result->'requirements') with ordinality as listed(item, ord)
        join public.class_requirements t on t.id = (item->>'id')::uuid), '[]'::jsonb),
      'posts', coalesce((select jsonb_agg(jsonb_build_object(
        'id', x.id, 'title', x.title, 'body', x.body, 'topic', x.topic, 'link', x.link,
        'kind',x.kind,'pinned',x.pinned,'date',(x.created_at at time zone 'Asia/Manila')::date,
        'author',coalesce(nullif(w.data#>>'{profile,name}',''),'Student'),
        'canEdit', case when x.kind = 'note' then x.author_id = p_student else role_name in ('Owner','Moderator') end
      ) order by x.pinned desc,x.created_at desc,x.id)
      from public.class_posts x left join public.firebase_student_workspaces w
        on w.project_id = p_project and w.user_id = x.author_id where x.class_id = c.id), '[]'::jsonb)
    );
  elsif p_action in ('savePost','deletePost') then
    if post_kind is null or post_kind not in ('note','announcement') then raise exception 'Choose a valid post type.'; end if;
    if post_kind = 'announcement' and role_name not in ('Owner','Moderator') then raise exception 'Only class admins and moderators can manage announcements.'; end if;
    post_id := (p_args->>'postId')::uuid;
    if p_action = 'deletePost' then
      delete from public.class_posts x where x.id = post_id and x.class_id = c.id and x.kind = post_kind
        and (post_kind = 'announcement' or x.author_id = p_student);
    else
      if length(title_text) not between 1 and 120 or length(body_text) not between 1 and 4000
        or length(topic_text) > 100 or length(link_text) > 500
        or (link_text <> '' and link_text !~* '^https?://[^[:space:]]+$') then
        raise exception 'Enter a title, text, and a valid web link if needed.';
      end if;
      if post_id is null then
        insert into public.class_posts(class_id,author_id,kind,title,body,topic,link,pinned)
          values (c.id,p_student,post_kind,title_text,body_text,topic_text,link_text,post_kind = 'announcement' and coalesce((p_args->>'pinned')::boolean,false));
      else
        update public.class_posts x set title = title_text,body = body_text,topic = topic_text,link = link_text,
          pinned = post_kind = 'announcement' and coalesce((p_args->>'pinned')::boolean,false)
          where x.id = post_id and x.class_id = c.id and x.kind = post_kind and (post_kind = 'announcement' or x.author_id = p_student);
      end if;
    end if;
    if not found then raise exception 'You do not have permission to change this post.'; end if;
    return jsonb_build_object('ok',true);
  elsif p_action = 'saveRequirement' then
    if coalesce(p_args->>'priority','Medium') not in ('High','Medium','Low') then raise exception 'Choose a valid priority.'; end if;
    perform set_config('studytrack.requirement_priority', coalesce(p_args->>'priority',''), true);
    result := public.studytrack_classes_core(p_project,p_student,p_action,p_args);
    perform set_config('studytrack.requirement_priority', '', true);
    return result;
  end if;
  return public.studytrack_classes_core(p_project,p_student,p_action,p_args);
end;
$$;

alter table public.class_requirements add column priority text not null default 'Medium' check (priority in ('High','Medium','Low'));
-- The original create branch generates an ID; set priority at insertion without
-- changing that RPC's existing response format.
create function public.set_requirement_priority() returns trigger language plpgsql set search_path = '' as $$
begin
  if current_setting('studytrack.requirement_priority', true) in ('High','Medium','Low') then
    new.priority := current_setting('studytrack.requirement_priority', true);
  end if;
  return new;
end;
$$;
create trigger class_requirement_priority before insert or update on public.class_requirements
for each row execute function public.set_requirement_priority();

revoke all on function public.studytrack_classes(text,text,text,jsonb) from public, anon, authenticated;
grant execute on function public.studytrack_classes(text,text,text,jsonb) to service_role;
