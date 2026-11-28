import { useState } from "react";
import { Link, NavLink, useParams, useNavigate } from "react-router-dom";
import {
  Plus,
  Users,
  Copy,
  ArrowUpRight,
  GraduationCap,
  Pin,
  Trash2,
  Settings,
} from "lucide-react";
import { useApp } from "../state/AppContext";
import {
  Avatar,
  Badge,
  Empty,
  Field,
  Icon,
  Modal,
  PageHeading,
  SearchInput,
  SectionHeading,
  TaskRow,
} from "../components/ui";
import { dateKey, displayDate, isOverdue } from "../lib/dates";
import type { ClassRoom, Role } from "../types";
import Notes from "./Notes";
import { OnlineClass, OnlineClasses } from "./OnlineClasses";
export default function Classes() {
  const { online } = useApp();
  return online ? <OnlineClasses /> : <DemoClasses />;
}

function DemoClasses() {
  const { data, update, toast } = useApp();
  const [modal, setModal] = useState<"create" | "join" | null>(null);
  const [q, setQ] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    if (modal === "join") {
      const code = String(form.get("code")).trim().toUpperCase();
      const found = data.classes.find((c) => c.invite === code);
      if (found) {
        setModal(null);
        toast("You are already a member of this class.");
        navigate(`/classes/${found.id}`);
        return;
      }
      if (code !== "STUDY101") {
        setError(
          "Demo code not found. Try STUDY101 to join the Academic Skills demo class.",
        );
        return;
      }
      const c: ClassRoom = {
        id: crypto.randomUUID(),
        name: "Academic Skills",
        code: "STUDY 101",
        instructor: "Prof. Casey Wilson",
        members: 18,
        role: "Member",
        invite: code,
        color: "teal",
        description: "Build effective study habits together.",
      };
      update((d) => ({ ...d, classes: [...d.classes, c] }));
      toast("Joined Academic Skills.");
      setModal(null);
      navigate(`/classes/${c.id}`);
    } else {
      const code = crypto
        .randomUUID()
        .replaceAll("-", "")
        .slice(0, 10)
        .toUpperCase();
      const c: ClassRoom = {
        id: crypto.randomUUID(),
        name: String(form.get("name")).trim(),
        code,
        instructor: data.profile.name,
        members: 1,
        role: "Owner",
        invite: code,
        color: "indigo",
        description: String(form.get("description")),
      };
      if (!c.name || !c.code) return;
      update((d) => ({ ...d, classes: [...d.classes, c] }));
      toast("Class created.");
      setModal(null);
      navigate(`/classes/${c.id}`);
    }
  }
  return (
    <>
      <PageHeading
        title="My classes"
        description="A shared space for your coursework and your people."
      >
        {
          <button
            className="btn"
            onClick={() => {
              setError("");
              setModal("join");
            }}
          >
            <Icon icon={Users} />
            Join class
          </button>
        }
        <button className="btn primary" onClick={() => setModal("create")}>
          <Icon icon={Plus} />
          Create class
        </button>
      </PageHeading>
      <div className="toolbar">
        <SearchInput
          value={q}
          onChange={setQ}
          placeholder="Search your classes..."
        />
        <span className="muted">
          {data.classes.length} classes this semester
        </span>
      </div>
      <div className="class-cards">
        {data.classes
          .filter((c) =>
            `${c.name} ${c.code}`.toLowerCase().includes(q.toLowerCase()),
          )
          .map((c) => (
            <article className="class-card" key={c.id}>
              <div className={`class-cover ${c.color}`}>
                <span className="class-symbol">
                  <GraduationCap size={28} />
                </span>
                <span>{c.code}</span>
              </div>
              <div className="class-card-body">
                <div className="row between">
                  <Badge tone={c.color}>{c.code}</Badge>
                  <Badge>{c.role}</Badge>
                </div>
                <Link to={`/classes/${c.id}`}>
                  <h2>{c.name}</h2>
                </Link>
                <p>{c.description}</p>
                <div className="instructor">
                  <Avatar name={c.instructor} />
                  <span>
                    {c.instructor}
                    <small>
                      {c.role === "Owner" && c.instructor === data.profile.name
                        ? "Class admin"
                        : "Instructor"}
                    </small>
                  </span>
                </div>
                <footer>
                  <span>
                    <Users size={15} />
                    {c.members} members
                  </span>
                  <Link to={`/classes/${c.id}`} className="text-link">
                    Open class
                    <ArrowUpRight size={15} />
                  </Link>
                </footer>
              </div>
            </article>
          ))}
      </div>
      {!data.classes.filter((c) =>
        `${c.name} ${c.code}`.toLowerCase().includes(q.toLowerCase()),
      ).length && (
        <Empty
          title="No classes found"
          description="Try another search or create a new class."
        />
      )}
      {modal && (
        <Modal
          title={modal === "create" ? "Create a class" : "Join a class"}
          onClose={() => setModal(null)}
        >
          <form className="form" onSubmit={submit}>
            {modal === "create" ? (
              <>
                <Field label="Class name">
                  <input autoFocus name="name" required maxLength={100} />
                </Field>
                <Field label="Description">
                  <textarea name="description" rows={3} />
                </Field>
              </>
            ) : (
              <Field
                label="Invitation code"
                hint="For this demo, try STUDY101. Codes for your current classes open their workspace."
              >
                <input
                  autoFocus
                  name="code"
                  required
                  onChange={() => setError("")}
                />
              </Field>
            )}
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <div className="modal-actions">
              <button
                className="btn"
                type="button"
                onClick={() => setModal(null)}
              >
                Cancel
              </button>
              <button className="btn primary">
                {modal === "create" ? "Create class" : "Join class"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
export function ClassWorkspace() {
  const { id, tab = "overview" } = useParams();
  const { data, online } = useApp();
  if (online && id && !data.classes.some((item) => item.id === id)) {
    return <OnlineClass key={id} id={id} tab={tab} />;
  }
  return <PrivateClassWorkspace />;
}

function PrivateClassWorkspace() {
  const { id, tab = "overview" } = useParams();
  const { data, update, toast, editTask, online } = useApp();
  const [announce, setAnnounce] = useState(false);
  const [manage, setManage] = useState(false);
  const [remove, setRemove] = useState<string | null>(null);
  const c = data.classes.find((c) => c.id === id);
  const navigate = useNavigate();
  if (!c)
    return (
      <Empty
        title="Class not found"
        description="This class may have been removed."
      >
        <Link className="btn" to="/classes">
          Back to classes
        </Link>
      </Empty>
    );
  const tasks = data.tasks.filter((t) => t.classId === id);
  const done = tasks.filter((t) => t.status === "Completed").length;
  const members = data.members.filter((m) => m.classId === id);
  const announcements = data.announcements.filter((a) => a.classId === id);
  const canManage = c.role !== "Member";
  const tabs = [
    "overview",
    "shared-tasks",
    "progress",
    "notes",
    "announcements",
    "members",
    "leaderboard",
  ];
  async function copy() {
    try {
      await navigator.clipboard.writeText(c!.invite);
      toast("Invitation code copied.");
    } catch {
      toast(
        "Copy unavailable. Select the invitation code to copy it manually.",
      );
    }
  }
  return (
    <>
      <Link className="back-link" to="/classes">
        My classes / {c.code}
      </Link>
      <PageHeading title={c.name} description={`${c.code} · ${c.instructor}`}>
        <Badge tone={c.color}>{c.role === "Owner" ? "Admin" : c.role}</Badge>
        {c.role === "Owner" && (
          <button className="btn" onClick={() => setManage(true)}>
            <Icon icon={Settings} />
            Class settings
          </button>
        )}
      </PageHeading>
      <div className="class-meta">
        <span>
          <Users size={16} />
          {c.members} members
        </span>
        {!online && (
          <span>
            Invitation code <code>{c.invite}</code>
            <button
              className="icon-btn"
              aria-label="Copy invitation code"
              onClick={copy}
            >
              <Icon icon={Copy} size={15} />
            </button>
          </span>
        )}
      </div>
      <nav className="tabs class-tabs" aria-label="Class workspace">
        {tabs.map((t) => (
          <NavLink
            key={t}
            to={`/classes/${id}/${t}`}
            className={tab === t ? "selected" : ""}
          >
            {t === "shared-tasks"
              ? "Shared tasks"
              : t.charAt(0).toUpperCase() + t.slice(1)}
          </NavLink>
        ))}
      </nav>
      {tab === "overview" && (
        <div className="two-columns">
          <section className="panel">
            <SectionHeading
              title="Shared requirements"
              to={`/classes/${id}/shared-tasks`}
            />
            <p className="panel-padding muted">
              Class-wide requirements, with your own completion status.
            </p>
            {tasks.length ? (
              tasks.map((t) => <TaskRow key={t.id} task={t} compact />)
            ) : (
              <Empty
                title="A fresh start"
                description="Shared requirements will appear here."
              />
            )}
          </section>
          <div>
            <section className="panel panel-padding">
              <h2>Your progress</h2>
              <div className="big-stat">
                {Math.round((done / Math.max(tasks.length, 1)) * 100)}
                <span>%</span>
              </div>
              <progress max={Math.max(tasks.length, 1)} value={done} />
              <p className="muted">
                {done} of {tasks.length} shared requirements completed
              </p>
            </section>
            <section className="panel panel-padding space-top">
              <h2>About this class</h2>
              <p>{c.description}</p>
              <p className="helper">
                Your task status and subtasks belong to you. Editing a shared
                requirement updates the class requirement.
              </p>
            </section>
          </div>
        </div>
      )}
      {tab === "shared-tasks" && (
        <>
          <div className="section-heading">
            <div>
              <h2>Shared requirements</h2>
              <p className="muted">
                Update your progress without changing anyone else’s.
              </p>
            </div>
            {canManage && (
              <button
                className="btn primary"
                onClick={() =>
                  editTask({
                    id: crypto.randomUUID(),
                    title: "",
                    description: "",
                    subject: c.name,
                    due: dateKey(),
                    priority: "Medium",
                    hours: 1,
                    status: "Pending",
                    classId: c.id,
                    type: "Assignment",
                    postedBy: data.profile.name,
                    subtasks: [],
                  })
                }
              >
                <Icon icon={Plus} />
                Add requirement
              </button>
            )}
          </div>
          {tasks.length ? (
            tasks.map((t) => (
              <section key={t.id} className="panel shared-task">
                <TaskRow task={t} />
                <p>{t.description}</p>
                <div className="row between">
                  <span className="helper">
                    {t.type} · Posted by {t.postedBy || "Class instructor"}
                  </span>
                  <Badge tone="indigo">Your status: {t.status}</Badge>
                </div>
                <p className="helper">
                  {Math.min(
                    members.length,
                    (
                      { t1: 3, t2: 2, t4: 1, t5: 0, t6: 1 } as Record<
                        string,
                        number
                      >
                    )[t.id] ?? 0,
                  )}{" "}
                  of {members.length} sample classmates completed · Demo summary
                </p>
              </section>
            ))
          ) : (
            <Empty
              title="No shared requirements yet"
              description={
                canManage
                  ? "Add an assignment, quiz, examination, or project."
                  : "Your class owner or moderator will post requirements here."
              }
            />
          )}
        </>
      )}
      {tab === "progress" && (
        <>
          <div className="metric-grid">
            {[
              ["Shared requirements", tasks.length],
              ["Your completed tasks", done],
              ["Your pending tasks", tasks.length - done],
              ["Your overdue tasks", tasks.filter(isOverdue).length],
            ].map(([label, value]) => (
              <div className="panel metric" key={label}>
                <span>{label}</span>
                <strong>{value}</strong>
              </div>
            ))}
          </div>
          <div className="panel panel-padding">
            <SectionHeading title="Member progress">
              <Link className="text-link" to="/settings">
                Visibility settings
              </Link>
            </SectionHeading>
            <p className="helper">
              Sample classmates’ weekly progress across 12 demo requirements.
              Your progress uses this class’s actual demo tasks.
            </p>
            {data.settings.progress && (
              <div className="member-progress">
                <Avatar name={data.profile.name} />
                <strong>{data.profile.name} (you)</strong>
                <progress value={done} max={Math.max(tasks.length, 1)} />
                <span>
                  {done}/{tasks.length}
                </span>
              </div>
            )}
            {members.map((m) => (
              <div className="member-progress" key={m.id}>
                <Avatar name={m.name} />
                <strong>{m.name}</strong>
                <progress value={m.completed} max={12} />
                <span>{Math.round((m.completed / 12) * 100)}%</span>
              </div>
            ))}
            {!data.settings.progress && (
              <p className="helper">
                Your progress is private. You’re hidden from this class’s member
                progress list.
              </p>
            )}
          </div>
        </>
      )}
      {tab === "notes" && <Notes classId={id} />}
      {tab === "announcements" && (
        <>
          <div className="section-heading">
            <h2>Class announcements</h2>
            {canManage && (
              <button className="btn primary" onClick={() => setAnnounce(true)}>
                <Icon icon={Plus} />
                Publish announcement
              </button>
            )}
          </div>
          {announcements.length ? (
            announcements
              .sort((a, b) => Number(b.pinned) - Number(a.pinned))
              .map((a) => (
                <article className="panel announcement" key={a.id}>
                  <div className="row between">
                    {a.pinned ? (
                      <Badge tone="amber">
                        <Pin size={12} />
                        Important · Pinned
                      </Badge>
                    ) : (
                      <Badge>Class update</Badge>
                    )}
                    {canManage && (
                      <button
                        className="btn small"
                        onClick={() =>
                          update((d) => ({
                            ...d,
                            announcements: d.announcements.map((x) =>
                              x.id === a.id ? { ...x, pinned: !x.pinned } : x,
                            ),
                          }))
                        }
                      >
                        {a.pinned ? "Unpin" : "Pin"}
                      </button>
                    )}
                  </div>
                  <h2>{a.title}</h2>
                  <p>{a.body}</p>
                  <footer>
                    <Avatar name={a.author} />
                    <span>
                      {a.author}
                      <small>{displayDate(a.date)}</small>
                    </span>
                  </footer>
                </article>
              ))
          ) : (
            <Empty
              title="Nothing announced yet"
              description="Class updates and important reminders will appear here."
            />
          )}
        </>
      )}
      {tab === "members" && (
        <section className="panel panel-padding">
          <SectionHeading title="Class members" />
          <p className="helper">
            Showing you and {members.length} sample members. {c.members} is the
            demo class enrollment total.
          </p>
          <div className="member-row">
            <Avatar name={data.profile.name} />
            <strong>{data.profile.name} (you)</strong>
            <Badge>{c.role}</Badge>
          </div>
          {members.map((m) => (
            <div className="member-row" key={m.id}>
              <Avatar name={m.name} />
              <strong>{m.name}</strong>
              {c.role === "Owner" ? (
                <>
                  <select
                    aria-label={`Role for ${m.name}`}
                    value={m.role}
                    onChange={(e) => {
                      update((d) => ({
                        ...d,
                        members: d.members.map((x) =>
                          x.id === m.id
                            ? { ...x, role: e.target.value as Role }
                            : x,
                        ),
                      }));
                      toast("Member role updated.");
                    }}
                  >
                    <option>Member</option>
                    <option>Moderator</option>
                  </select>
                  <button
                    className="icon-btn danger-text"
                    aria-label={`Remove ${m.name}`}
                    onClick={() => setRemove(m.id)}
                  >
                    <Icon icon={Trash2} />
                  </button>
                </>
              ) : (
                <Badge>{m.role}</Badge>
              )}
            </div>
          ))}
        </section>
      )}
      {tab === "leaderboard" && (
        <section className="panel panel-padding">
          <SectionHeading title="Class leaderboard" />
          <p className="helper">
            {online
              ? "Only you have access to this private workspace class."
              : "Class rankings include sample classmates in demo mode."}
          </p>
          <ol className="class-rankings">
            {[
              ...members.map((member) => ({
                id: member.id,
                name: member.name,
                points: member.points,
              })),
              ...(data.settings.leaderboard
                ? [
                    {
                      id: "me",
                      name: `${data.profile.name} (you)`,
                      points:
                        tasks.filter(
                          (task) =>
                            task.status === "Completed" &&
                            task.completedAt &&
                            task.completedAt <= task.due,
                        ).length * 10,
                    },
                  ]
                : []),
            ]
              .sort((a, b) => b.points - a.points)
              .map((member, index) => (
                <li className="class-request-row" key={member.id}>
                  <span>
                    {index + 1}. {member.name}
                  </span>
                  <Badge tone="indigo">{member.points} pts</Badge>
                </li>
              ))}
          </ol>
        </section>
      )}
      {!tabs.includes(tab) && (
        <Empty title="Page not found" description="Choose a class tab above." />
      )}
      {announce && (
        <Modal title="Publish announcement" onClose={() => setAnnounce(false)}>
          <form
            className="form"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              update((d) => ({
                ...d,
                announcements: [
                  {
                    id: crypto.randomUUID(),
                    title: String(f.get("title")),
                    body: String(f.get("body")),
                    pinned: f.get("pinned") === "on",
                    author: data.profile.name,
                    date: dateKey(),
                    classId: c.id,
                  },
                  ...d.announcements,
                ],
              }));
              toast("Announcement published.");
              setAnnounce(false);
            }}
          >
            <Field label="Title">
              <input name="title" required autoFocus />
            </Field>
            <Field label="Announcement">
              <textarea name="body" required rows={5} />
            </Field>
            <label className="checkbox-label">
              <input name="pinned" type="checkbox" />
              Mark as important and pin
            </label>
            <div className="modal-actions">
              <button className="btn primary">Publish announcement</button>
            </div>
          </form>
        </Modal>
      )}
      {manage && (
        <Modal title="Class settings" onClose={() => setManage(false)}>
          <form
            className="form"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const name = String(f.get("name"));
              update((d) => ({
                ...d,
                classes: d.classes.map((x) =>
                  x.id === c.id
                    ? { ...x, name, description: String(f.get("description")) }
                    : x,
                ),
                tasks: d.tasks.map((t) =>
                  t.classId === c.id ? { ...t, subject: name } : t,
                ),
                notes: d.notes.map((n) =>
                  n.classId === c.id ? { ...n, subject: name } : n,
                ),
                sessions: d.sessions.map((s) =>
                  s.subject === c.name ? { ...s, subject: name } : s,
                ),
              }));
              setManage(false);
              toast("Class settings saved.");
            }}
          >
            <Field label="Class name">
              <input required name="name" defaultValue={c.name} />
            </Field>
            <Field label="Description">
              <textarea name="description" defaultValue={c.description} />
            </Field>
            <div className="modal-actions">
              <button className="btn primary">Save changes</button>
            </div>
          </form>
        </Modal>
      )}
      {remove && (
        <Modal title="Remove class member?" onClose={() => setRemove(null)}>
          <div className="form">
            <p>This removes the member from this demo class.</p>
            <div className="modal-actions">
              <button className="btn" onClick={() => setRemove(null)}>
                Cancel
              </button>
              <button
                className="btn danger"
                onClick={() => {
                  update((d) => ({
                    ...d,
                    members: d.members.filter((m) => m.id !== remove),
                    classes: d.classes.map((x) =>
                      x.id === c.id
                        ? { ...x, members: Math.max(1, x.members - 1) }
                        : x,
                    ),
                  }));
                  setRemove(null);
                  toast("Member removed.");
                }}
              >
                Remove member
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
