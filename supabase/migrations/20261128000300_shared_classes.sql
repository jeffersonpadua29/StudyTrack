create table public.class_groups (
  id uuid primary key default gen_random_uuid(),
  project_id text not null,
  owner_id text not null,
  invite_code text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)),
  name text not null check (length(btrim(name)) between 1 and 100),
  description text not null default '' check (length(description) <= 1000),
  created_at timestamptz not null default now()
);

create table public.class_group_members (
  class_id uuid not null references public.class_groups(id) on delete cascade,
  student_id text not null,
  role text not null check (role in ('Owner', 'Moderator', 'Member')),
  ranked boolean not null default false,
  primary key (class_id, student_id)
);
create index class_members_by_student on public.class_group_members(student_id, class_id);

create table public.class_join_requests (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.class_groups(id) on delete cascade,
  student_id text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  unique (class_id, student_id)
);
create index class_requests_by_student on public.class_join_requests(student_id, class_id);

create table public.class_requirements (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.class_groups(id) on delete cascade,
  title text not null check (length(btrim(title)) between 1 and 120),
  description text not null default '' check (length(description) <= 4000),
  due date not null,
  kind text not null check (kind in ('Assignment', 'Quiz', 'Examination', 'Project', 'Other')),
  created_at timestamptz not null default now(),
  unique (class_id, id)
);

create table public.class_requirement_progress (
  class_id uuid not null,
  requirement_id uuid not null,
  student_id text not null,
  status text not null check (status in ('Pending', 'In Progress', 'Completed')),
  first_completed_at timestamptz,
  on_time boolean not null default false,
  primary key (requirement_id, student_id),
  foreign key (class_id, requirement_id) references public.class_requirements(class_id, id) on delete cascade,
  foreign key (class_id, student_id) references public.class_group_members(class_id, student_id) on delete cascade
);

alter table public.class_groups enable row level security;
alter table public.class_group_members enable row level security;
alter table public.class_join_requests enable row level security;
alter table public.class_requirements enable row level security;
alter table public.class_requirement_progress enable row level security;
revoke all on public.class_groups, public.class_group_members, public.class_join_requests,
  public.class_requirements, public.class_requirement_progress from public, anon, authenticated;

create function public.studytrack_classes(p_project text, p_student text, p_action text, p_args jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  classroom public.class_groups%rowtype;
  role_name text;
  is_ranked boolean;
  target_request public.class_join_requests%rowtype;
  target_requirement public.class_requirements%rowtype;
  target_requirement_id uuid;
  next_status text;
  class_name text := btrim(coalesce(p_args->>'name', ''));
  description_text text := btrim(coalesce(p_args->>'description', ''));
  title_text text := btrim(coalesce(p_args->>'title', ''));
  week_start timestamptz := date_trunc('week', now() at time zone 'Asia/Manila') at time zone 'Asia/Manila';
begin
  if p_project is null or p_student is null or p_student = '' then
    raise exception 'Sign in to manage classes.';
  end if;

  if p_action = 'list' then
    return jsonb_build_object(
      'classes', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', c.id, 'name', c.name, 'description', c.description, 'role', m.role,
          'members', (select count(*) from public.class_group_members cm where cm.class_id = c.id),
          'requirements', (select count(*) from public.class_requirements t where t.class_id = c.id),
          'completed', (select count(*) from public.class_requirement_progress cp
            where cp.class_id = c.id and cp.student_id = p_student and cp.status = 'Completed'),
          'pending', case when m.role = 'Owner' then
            (select count(*) from public.class_join_requests r where r.class_id = c.id and r.status = 'pending') else 0 end
        ) order by c.created_at desc)
        from public.class_group_members m join public.class_groups c on c.id = m.class_id
        where c.project_id = p_project and m.student_id = p_student
      ), '[]'::jsonb),
      'requests', coalesce((
        select jsonb_agg(jsonb_build_object('id', r.id, 'name', c.name, 'status', r.status) order by r.created_at desc)
        from public.class_join_requests r join public.class_groups c on c.id = r.class_id
        where c.project_id = p_project and r.student_id = p_student and r.status <> 'approved'
      ), '[]'::jsonb)
    );
  end if;

  if p_action = 'create' then
    if length(class_name) not between 1 and 100 or length(description_text) > 1000 then
      raise exception 'Enter a class name and a description of up to 1,000 characters.';
    end if;
    -- The unique code constraint protects concurrent class creation.
    loop
      insert into public.class_groups(project_id, owner_id, name, description)
        values (p_project, p_student, class_name, description_text)
        on conflict (invite_code) do nothing returning * into classroom;
      exit when found;
    end loop;
    insert into public.class_group_members(class_id, student_id, role)
      values (classroom.id, p_student, 'Owner');
    return jsonb_build_object('id', classroom.id);
  end if;

  if p_action = 'join' then
    select * into classroom from public.class_groups
      where project_id = p_project and invite_code = upper(btrim(p_args->>'code'));
    if not found then raise exception 'That invitation code does not match a class.'; end if;
    if exists (select 1 from public.class_group_members where class_id = classroom.id and student_id = p_student) then
      return jsonb_build_object('id', classroom.id, 'status', 'approved');
    end if;
    insert into public.class_join_requests(class_id, student_id) values (classroom.id, p_student)
      on conflict (class_id, student_id) do nothing;
    select * into target_request from public.class_join_requests
      where class_id = classroom.id and student_id = p_student;
    return jsonb_build_object('id', classroom.id, 'status', target_request.status);
  end if;

  select c.* into classroom from public.class_groups c
    where c.project_id = p_project and c.id = (p_args->>'classId')::uuid;
  select m.role, m.ranked into role_name, is_ranked from public.class_group_members m
    where m.class_id = classroom.id and m.student_id = p_student;
  if role_name is null then raise exception 'This class is only available to approved members.'; end if;

  if p_action = 'detail' then
    return jsonb_build_object(
      'id', classroom.id, 'name', classroom.name, 'description', classroom.description,
      'role', role_name, 'ranked', is_ranked,
      'code', case when role_name = 'Owner' then classroom.invite_code end,
      'members', coalesce((
        select jsonb_agg(jsonb_build_object('id', m.student_id, 'role', m.role,
          'name', coalesce(nullif(w.data#>>'{profile,name}', ''), 'Student')) order by
          case m.role when 'Owner' then 0 when 'Moderator' then 1 else 2 end,
          coalesce(w.data#>>'{profile,name}', ''), m.student_id)
        from public.class_group_members m
        left join public.firebase_student_workspaces w on w.project_id = p_project and w.user_id = m.student_id
        where m.class_id = classroom.id
      ), '[]'::jsonb),
      'requests', case when role_name = 'Owner' then coalesce((
        select jsonb_agg(jsonb_build_object('id', r.id,
          'name', coalesce(nullif(w.data#>>'{profile,name}', ''), 'Student')) order by r.created_at, r.id)
        from public.class_join_requests r
        left join public.firebase_student_workspaces w on w.project_id = p_project and w.user_id = r.student_id
        where r.class_id = classroom.id and r.status = 'pending'
      ), '[]'::jsonb) else '[]'::jsonb end,
      'requirements', coalesce((
        select jsonb_agg(jsonb_build_object('id', t.id, 'title', t.title, 'description', t.description,
          'due', t.due, 'kind', t.kind, 'status', coalesce(p.status, 'Pending')) order by t.due, t.created_at, t.id)
        from public.class_requirements t
        left join public.class_requirement_progress p on p.requirement_id = t.id and p.student_id = p_student
        where t.class_id = classroom.id
      ), '[]'::jsonb),
      'leaderboard', coalesce((
        select jsonb_agg(jsonb_build_object('id', scores.student_id, 'name', scores.name, 'points', scores.points, 'you', scores.you)
          order by scores.points desc, scores.name, scores.student_id)
        from (
          select m.student_id, coalesce(nullif(w.data#>>'{profile,name}', ''), 'Student') as name,
            (count(p.requirement_id) * 10)::int as points, m.student_id = p_student as you
          from public.class_group_members m
          left join public.firebase_student_workspaces w on w.project_id = p_project and w.user_id = m.student_id
          left join public.class_requirement_progress p on p.class_id = m.class_id and p.student_id = m.student_id
            and p.on_time and p.first_completed_at >= week_start
          where m.class_id = classroom.id and m.ranked
          group by m.student_id, w.data#>>'{profile,name}'
        ) scores
      ), '[]'::jsonb)
    );
  elsif p_action = 'review' then
    if role_name <> 'Owner' or classroom.owner_id <> p_student then raise exception 'Only the class admin can review join requests.'; end if;
    next_status := p_args->>'decision';
    if next_status is null or next_status not in ('approved', 'rejected') then raise exception 'Choose approve or reject.'; end if;
    update public.class_join_requests set status = next_status
      where class_id = classroom.id and id = (p_args->>'requestId')::uuid and status = 'pending'
      returning * into target_request;
    if not found then raise exception 'This request has already been reviewed.'; end if;
    if next_status = 'approved' then
      insert into public.class_group_members(class_id, student_id, role)
        values (classroom.id, target_request.student_id, 'Member') on conflict do nothing;
    end if;
  elsif p_action = 'rank' then
    if jsonb_typeof(p_args->'enabled') is distinct from 'boolean' then raise exception 'Choose a leaderboard preference.'; end if;
    update public.class_group_members set ranked = (p_args->>'enabled')::boolean
      where class_id = classroom.id and student_id = p_student;
  elsif p_action = 'saveRequirement' then
    if role_name not in ('Owner', 'Moderator') then raise exception 'Only class admins and moderators can manage requirements.'; end if;
    if length(title_text) not between 1 and 120 or length(description_text) > 4000
      or coalesce(p_args->>'kind', '') not in ('Assignment', 'Quiz', 'Examination', 'Project', 'Other')
      or coalesce(p_args->>'due', '') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
      raise exception 'Enter a title, type, and valid deadline.';
    end if;
    target_requirement_id := (p_args->>'requirementId')::uuid;
    if target_requirement_id is null then
      insert into public.class_requirements(class_id, title, description, due, kind)
        values (classroom.id, title_text, description_text, (p_args->>'due')::date, p_args->>'kind');
    else
      update public.class_requirements set title = title_text, description = description_text, due = (p_args->>'due')::date, kind = p_args->>'kind'
        where id = target_requirement_id and class_id = classroom.id;
      if not found then raise exception 'This requirement is no longer available.'; end if;
    end if;
  elsif p_action = 'progress' then
    next_status := p_args->>'status';
    if next_status is null or next_status not in ('Pending', 'In Progress', 'Completed') then raise exception 'Choose a valid progress status.'; end if;
    select * into target_requirement from public.class_requirements
      where class_id = classroom.id and id = (p_args->>'requirementId')::uuid;
    if not found then raise exception 'This requirement is no longer available.'; end if;
    insert into public.class_requirement_progress as p(class_id, requirement_id, student_id, status, first_completed_at, on_time)
      values (classroom.id, target_requirement.id, p_student, next_status,
        case when next_status = 'Completed' then now() end,
        next_status = 'Completed' and (now() at time zone 'Asia/Manila')::date <= target_requirement.due)
      on conflict (requirement_id, student_id) do update set status = excluded.status,
        first_completed_at = coalesce(p.first_completed_at, excluded.first_completed_at),
        on_time = case when p.first_completed_at is null then excluded.on_time else p.on_time end;
  else
    raise exception 'Unknown class action.';
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.studytrack_classes(text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.studytrack_classes(text, text, text, jsonb) to service_role;
