import ClassLeaderboard from "../components/ClassLeaderboard";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { Copy, Plus, RefreshCw, Users } from "lucide-react";
import { useLiveUpdates } from "../lib/liveUpdates";
import ClassPosts from "./ClassPosts";
import { TaskDetails } from "../components/TaskDetails";
import type { Status } from "../types";
import {
  Avatar,
  Badge,
  Empty,
  Field,
  Icon,
  Modal,
  PageHeading,
  SearchInput,
} from "../components/ui";
import ClassCard from "../components/ClassCard";
import { useApp } from "../state/AppContext";
import { dateKey, displayDate } from "../lib/dates";
import {
  classAction,
  type ClassDetails,
  type ClassDirectory,
  type RequestStatus,
  type Requirement,
} from "../services/classes";

const roleLabel = (role: string) => (role === "Owner" ? "Admin" : role);
const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "The class service is unavailable.";
const classTabs = [
  ["overview", "Overview"],
  ["shared-tasks", "Shared tasks"],
  ["notes", "Shared notes"],
  ["announcements", "Announcements"],
  ["members", "Members"],
  ["leaderboard", "Leaderboard"],
];
const requirementTypes = [
  "Assignment",
  "Quiz",
  "Examination",
  "Project",
  "Other",
];

export function OnlineClasses() {
  const { data, toast } = useApp();
  const navigate = useNavigate();
  const [directory, setDirectory] = useState<ClassDirectory>();
  const [modal, setModal] = useState<"create" | "join">();
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const listVersion = useRef(0);

  async function reload() {
    const version = ++listVersion.current;
    setLoading(true);
    setError("");
    try {
      const latest = await classAction<ClassDirectory>("list");
      if (version === listVersion.current) setDirectory(latest);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      if (version === listVersion.current) setLoading(false);
    }
  }

  useEffect(() => {
    void reload();
  }, []);

  useLiveUpdates(async () => {
    const version = listVersion.current;
    try {
      const latest = await classAction<ClassDirectory>("list");
      if (version === listVersion.current) {
        setDirectory((previous) =>
          JSON.stringify(previous) === JSON.stringify(latest)
            ? previous
            : latest,
        );
        setError("");
      }
    } catch {
      /* Keep the last visible class list during a temporary outage. */
    }
  }, !loading && !submitting);

  async function restore(id: string) {
    setSubmitting(true);
    try {
      await classAction("restore", { classId: id });
      await reload();
      toast("Class restored.");
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setSubmitting(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setSubmitting(true);
    setFormError("");
    try {
      if (modal === "create") {
        const { id } = await classAction<{ id: string }>("create", fields);
        navigate(`/classes/${id}`);
        return;
      }
      const { id, status } = await classAction<{
        id: string;
        status: RequestStatus;
      }>("join", fields);
      setModal(undefined);
      if (status === "approved") navigate(`/classes/${id}`);
      else {
        toast(
          status === "pending"
            ? "Request pending. The class admin will review it."
            : "The class admin declined this request.",
        );
        void reload();
      }
    } catch (failure) {
      setFormError(errorMessage(failure));
    } finally {
      setSubmitting(false);
    }
  }

  function open(next: "create" | "join") {
    setFormError("");
    setModal(next);
  }

  const filter = query.trim().toLowerCase();
  const classes =
    directory?.classes.filter(({ name }) =>
      name.toLowerCase().includes(filter),
    ) ?? [];
  const privateClasses = data.classes.filter(({ name }) =>
    name.toLowerCase().includes(filter),
  );
  return (
    <>
      <PageHeading
        title="My classes"
        description="Create a class or use an invitation code to ask to join one."
      >
        <button className="btn" onClick={() => open("join")}>
          <Icon icon={Users} /> Join class
        </button>
        <button className="btn primary" onClick={() => open("create")}>
          <Icon icon={Plus} /> Add class
        </button>
      </PageHeading>
      <div className="toolbar">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search your classes..."
        />
        <button
          className="btn"
          onClick={() => void reload()}
          disabled={loading}
        >
          <Icon icon={RefreshCw} /> Refresh classes
        </button>
      </div>
      {loading && <p role="status">Checking classes and requests…</p>}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {!!directory?.requests.length && (
        <section className="panel panel-padding class-request-panel">
          <h2>Your join requests</h2>
          {directory.requests.map((request) => (
            <div className="class-request-row" key={request.id}>
              <strong>{request.name}</strong>
              <Badge tone={request.status === "pending" ? "amber" : "rose"}>
                {request.status === "pending"
                  ? "Waiting for approval"
                  : "Declined"}
              </Badge>
            </div>
          ))}
        </section>
      )}
      <div className="class-cards">
        {classes.map((item) => (
          <ClassCard
            key={item.id}
            id={item.id}
            name={item.name}
            role={item.role}
            description={item.description}
            members={item.members}
            complete={item.completed}
            total={item.requirements}
            action={
              item.pending > 0 ? (
                <Link className="text-link" to={`/classes/${item.id}/members`}>
                  Review requests ({item.pending})
                </Link>
              ) : undefined
            }
          />
        ))}
      </div>
      {!loading &&
        !error &&
        classes.length === 0 &&
        privateClasses.length === 0 && (
          <Empty
            title={filter ? "No classes match" : "No classes yet"}
            description={
              filter
                ? "Try a different class name."
                : "Create a class or ask to join one using an invitation code."
            }
          />
        )}
      {!!privateClasses.length && (
        <section className="panel panel-padding class-request-panel">
          <h2>Private workspace classes</h2>
          {privateClasses.map((item) => (
            <div className="class-request-row" key={item.id}>
              <Link className="text-link" to={`/classes/${item.id}`}>
                {item.name}
              </Link>
              <Badge>Private</Badge>
            </div>
          ))}
        </section>
      )}
      {!!directory?.archived?.length && (
        <details className="panel panel-padding class-request-panel">
          <summary>Deleted classes</summary>
          {directory.archived.map((item) => (
            <div key={item.id} className="class-request-row">
              <strong>{item.name}</strong>
              <button
                className="btn"
                disabled={submitting}
                onClick={() => void restore(item.id)}
              >
                Restore class
              </button>
            </div>
          ))}
        </details>
      )}
      {modal && (
        <Modal
          title={modal === "create" ? "Create a class" : "Join a class"}
          onClose={() => {
            if (!submitting) setModal(undefined);
          }}
        >
          <form className="form" onSubmit={submit}>
            {modal === "create" ? (
              <>
                <Field label="Class name">
                  <input name="name" required maxLength={100} autoFocus />
                </Field>
                <Field label="Description (optional)">
                  <textarea name="description" maxLength={1000} rows={3} />
                </Field>
                <p className="helper">
                  You’ll be the class admin. StudyTrack will generate an
                  invitation code.
                </p>
              </>
            ) : (
              <Field
                label="Invitation code"
                hint="Ask the class admin for the code. They’ll review your request before you can access the class."
              >
                <input
                  name="code"
                  required
                  maxLength={32}
                  autoFocus
                  autoCapitalize="characters"
                  autoComplete="off"
                  spellCheck={false}
                />
              </Field>
            )}
            {formError && (
              <p className="error" role="alert">
                {formError}
              </p>
            )}
            <div className="modal-actions">
              <button
                className="btn"
                type="button"
                disabled={submitting}
                onClick={() => setModal(undefined)}
              >
                Cancel
              </button>
              <button className="btn primary" disabled={submitting}>
                {submitting
                  ? "Please wait…"
                  : modal === "create"
                    ? "Create class"
                    : "Request to join"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

export function OnlineClass({ id, tab }: { id: string; tab: string }) {
  const { toast } = useApp();
  const navigate = useNavigate();
  const { hash } = useLocation();
  const [classroom, setClassroom] = useState<ClassDetails>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [editor, setEditor] = useState<Requirement | "new">();
  const [editorError, setEditorError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [settings, setSettings] = useState(false);
  const [deleteName, setDeleteName] = useState("");
  const mutation = useRef(0);
  const requirement =
    tab === "shared-tasks" && hash.startsWith("#requirement-")
      ? classroom?.requirements.find(
          (item) => item.id === hash.slice("#requirement-".length),
        )
      : undefined;
  function closeDetails() {
    navigate(`/classes/${id}/shared-tasks`, { replace: true });
  }
  function setProgress(item: Requirement, status: Status) {
    void change(
      "progress",
      { requirementId: item.id, status },
      status === "Completed"
        ? "Task completed."
        : status === "In Progress"
          ? "Task started."
          : "Task reopened.",
    );
  }

  useEffect(() => {
    let active = true;
    setRefreshing(true);
    classAction<ClassDetails>("detail", { classId: id })
      .then(
        (result) => {
          if (active) setClassroom(result);
        },
        (failure: unknown) => {
          if (active) setError(errorMessage(failure));
        },
      )
      .finally(() => {
        if (active) setRefreshing(false);
      });
    return () => {
      active = false;
    };
  }, [id, refresh]);

  useLiveUpdates(async () => {
    const version = mutation.current;
    try {
      const latest = await classAction<ClassDetails>("detail", { classId: id });
      if (version === mutation.current) {
        setClassroom((previous) =>
          JSON.stringify(previous) === JSON.stringify(latest)
            ? previous
            : latest,
        );
        setError((previous) =>
          /deleted|approved members/.test(previous) ? "" : previous,
        );
      }
    } catch (failure) {
      if (
        version === mutation.current &&
        /deleted|approved members/.test(errorMessage(failure))
      ) {
        setError(errorMessage(failure));
        setClassroom(undefined);
      }
    }
  }, !refreshing && !busy);

  async function change(action: string, fields: object, success: string) {
    if (refreshing || busy) return false;
    mutation.current++;
    setBusy(true);
    setError("");
    setEditorError("");
    const changesRequirement =
      action === "saveRequirement" || action === "deleteRequirement";
    try {
      await classAction(action, { classId: id, ...fields });
    } catch (failure) {
      (changesRequirement ? setEditorError : setError)(errorMessage(failure));
      setBusy(false);
      return false;
    }
    if (changesRequirement) setEditor(undefined);
    if (action === "deleteRequirement" && "requirementId" in fields) {
      setClassroom((previous) =>
        previous && id === previous.id
          ? {
              ...previous,
              requirements: previous.requirements.filter(
                (item) => item.id !== fields.requirementId,
              ),
            }
          : previous,
      );
    }
    toast(success);
    if (action === "archive") {
      navigate("/classes", { replace: true });
      return true;
    }
    try {
      setClassroom(await classAction<ClassDetails>("detail", { classId: id }));
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
    return true;
  }

  function refreshClass() {
    setError("");
    setRefreshing(true);
    setRefresh((value) => value + 1);
  }

  if (!classroom)
    return (
      <>
        <Link className="back-link" to="/classes">
          My classes
        </Link>
        {error ? (
          <div>
            <p className="error" role="alert">
              {error}
            </p>
            <button
              className="btn"
              disabled={refreshing}
              onClick={refreshClass}
            >
              Retry
            </button>
          </div>
        ) : (
          <p role="status">Opening class…</p>
        )}
      </>
    );
  const canManage = classroom.role !== "Member";
  const completed = classroom.requirements.filter(
    (requirement) => requirement.status === "Completed",
  ).length;
  const draft = editor && editor !== "new" ? editor : undefined;
  return (
    <>
      <Link className="back-link" to="/classes">
        My classes
      </Link>
      <PageHeading
        title={classroom.name}
        description={
          classroom.description ||
          `${classroom.members.length} ${classroom.members.length === 1 ? "member" : "members"}`
        }
      >
        <Badge tone="indigo">{roleLabel(classroom.role)}</Badge>
        {classroom.role === "Owner" && (
          <button
            className="btn"
            onClick={() => {
              setDeleteName("");
              setSettings(true);
            }}
          >
            Class settings
          </button>
        )}
        <button
          className="btn"
          type="button"
          disabled={busy || refreshing}
          onClick={refreshClass}
        >
          <Icon icon={RefreshCw} /> Refresh class
        </button>
        {classroom.requests.length > 0 && (
          <Link className="btn" to={`/classes/${id}/members`}>
            Review requests ({classroom.requests.length})
          </Link>
        )}
      </PageHeading>
      {classroom.code && (
        <div className="class-meta">
          <span>
            Invitation code <code>{classroom.code}</code>
            <button
              className="icon-btn"
              aria-label="Copy invitation code"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(classroom.code!);
                  toast("Invitation code copied.");
                } catch {
                  toast("Select the invitation code to copy it.");
                }
              }}
            >
              <Icon icon={Copy} />
            </button>
          </span>
        </div>
      )}
      <nav className="tabs class-tabs" aria-label="Class workspace">
        {classTabs.map(([key, label]) => (
          <NavLink
            key={key}
            end
            to={key === "overview" ? `/classes/${id}` : `/classes/${id}/${key}`}
            className={tab === key ? "selected" : undefined}
          >
            {label}
          </NavLink>
        ))}
      </nav>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {tab === "overview" && (
        <section className="panel panel-padding">
          <h2>Your progress</h2>
          <p>
            {completed} of {classroom.requirements.length} shared requirements
            completed.
          </p>
          <progress
            value={completed}
            max={Math.max(1, classroom.requirements.length)}
            aria-label="Class task progress"
          />
          <div className="row wrap space-top">
            <Link className="btn" to={`/classes/${id}/shared-tasks`}>
              Open shared tasks
            </Link>
          </div>
          {!!classroom.posts?.length && (
            <section className="space-top">
              <h3>Recent class activity</h3>
              {classroom.posts.slice(0, 5).map((post) => (
                <div className="class-request-row" key={post.id}>
                  <Link
                    className="text-link"
                    to={`/classes/${id}/${post.kind === "note" ? "notes" : "announcements"}`}
                  >
                    {post.title}
                  </Link>
                  <span>
                    {post.kind === "note"
                      ? "Shared note"
                      : post.pinned
                        ? "Pinned announcement"
                        : "Announcement"}
                  </span>
                </div>
              ))}
            </section>
          )}
        </section>
      )}
      {(tab === "notes" || tab === "announcements") && (
        <ClassPosts
          key={tab}
          kind={tab === "notes" ? "note" : "announcement"}
          posts={classroom.posts ?? []}
          canManage={canManage}
          busy={busy}
          change={change}
          error={error}
        />
      )}
      {tab === "shared-tasks" && (
        <>
          <div className="section-heading">
            <h2>Shared requirements</h2>
            {canManage && (
              <button
                className="btn primary"
                disabled={busy}
                onClick={() => {
                  setEditorError("");
                  setEditor("new");
                }}
              >
                <Icon icon={Plus} /> Add requirement
              </button>
            )}
          </div>
          {classroom.requirements.length === 0 && (
            <Empty
              title="No shared requirements yet"
              description={
                canManage
                  ? "Add a requirement to share it with this class."
                  : "Requirements from the admin will appear here."
              }
            />
          )}
          {classroom.requirements.map((item) => (
            <article
              className="panel requirement-row"
              key={item.id}
              id={`requirement-${item.id}`}
            >
              <input
                type="checkbox"
                aria-label={`${item.status === "Completed" ? "Reopen" : "Complete"} ${item.title}`}
                checked={item.status === "Completed"}
                disabled={busy || refreshing}
                onChange={(event) =>
                  setProgress(
                    item,
                    event.currentTarget.checked ? "Completed" : "Pending",
                  )
                }
              />
              <Link
                to={`#requirement-${item.id}`}
                className="requirement-title"
              >
                <strong>{item.title}</strong>
                <span>
                  {item.kind} · Due{" "}
                  <time dateTime={item.due}>{displayDate(item.due)}</time>
                </span>
              </Link>
              <Badge tone={item.status === "Completed" ? "teal" : "indigo"}>
                {item.status}
              </Badge>
            </article>
          ))}
        </>
      )}
      {requirement && !editor && (
        <TaskDetails
          task={{
            ...requirement,
            subject: classroom.name,
            type: requirement.kind,
            priority: requirement.priority ?? "Medium",
          }}
          close={closeDetails}
          busy={busy || refreshing}
          error={error}
          onStatus={(status) => setProgress(requirement, status)}
          edit={
            canManage
              ? () => {
                  closeDetails();
                  setEditorError("");
                  setEditor(requirement);
                }
              : undefined
          }
          plan={
            <Link className="btn" to={`/planner?requirement=${requirement.id}`}>
              Plan study time
            </Link>
          }
        />
      )}
      {tab === "members" && (
        <>
          {classroom.role === "Owner" && (
            <section className="panel panel-padding class-request-panel">
              <h2>Join requests</h2>
              {classroom.requests.length === 0 && (
                <p>No requests waiting for review.</p>
              )}
              {classroom.requests.map((request) => (
                <div className="class-request-row" key={request.id}>
                  <div className="row">
                    <Avatar name={request.name} />
                    <strong>{request.name}</strong>
                  </div>
                  <div className="row wrap">
                    <button
                      className="btn"
                      aria-label={`Reject ${request.name}`}
                      disabled={busy}
                      onClick={() =>
                        void change(
                          "review",
                          { requestId: request.id, decision: "rejected" },
                          "Request declined.",
                        )
                      }
                    >
                      Reject
                    </button>
                    <button
                      className="btn primary"
                      aria-label={`Approve ${request.name}`}
                      disabled={busy}
                      onClick={() =>
                        void change(
                          "review",
                          { requestId: request.id, decision: "approved" },
                          "Student approved.",
                        )
                      }
                    >
                      Approve
                    </button>
                  </div>
                </div>
              ))}
            </section>
          )}
          <section className="panel panel-padding">
            <h2>Class members</h2>
            {classroom.members.map((member) => (
              <div className="member-row" key={member.id}>
                <Avatar name={member.name} image={member.avatar} />
                <strong>
                  {member.name}
                  {member.you && " (you)"}
                </strong>
                <Badge>{roleLabel(member.role)}</Badge>
              </div>
            ))}
          </section>
        </>
      )}
      {tab === "leaderboard" && (
        <section className="panel panel-padding">
          <div className="section-heading">
            <div>
              <h2>Weekly class leaderboard</h2>
              <p>
                Earn 10 points the first time you complete a shared requirement
                on time.
              </p>
            </div>
            <button
              className="btn"
              disabled={busy}
              onClick={() =>
                void change(
                  "rank",
                  { enabled: !classroom.ranked },
                  classroom.ranked
                    ? "You left the leaderboard."
                    : "You joined the leaderboard.",
                )
              }
            >
              {classroom.ranked ? "Leave leaderboard" : "Join leaderboard"}
            </button>
          </div>
          <ClassLeaderboard
            participants={classroom.leaderboard.map((member) => ({
              ...member,
              avatar: classroom.members.find(
                (profile) => profile.id === member.id,
              )?.avatar,
            }))}
          />
        </section>
      )}
      {!classTabs.some(([key]) => key === tab) && (
        <Empty
          title="Class tab unavailable"
          description="Choose a tab above to continue."
        />
      )}
      {settings && (
        <Modal
          title="Class settings"
          onClose={() => {
            if (!busy) setSettings(false);
          }}
        >
          <form
            className="form"
            onSubmit={(event) => {
              event.preventDefault();
              if (deleteName === classroom.name)
                void change(
                  "archive",
                  { name: deleteName },
                  "Class deleted. You can restore it from My classes.",
                );
            }}
          >
            <p>
              Deleting this class removes it from members’ workspaces and pauses
              its invitation code. You can restore the class and its shared work
              from My classes.
            </p>
            <Field label={`Type ${classroom.name} to confirm`}>
              <input
                value={deleteName}
                onChange={(event) => setDeleteName(event.target.value)}
              />
            </Field>
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
            <div className="modal-actions">
              <button
                className="btn danger"
                disabled={busy || deleteName !== classroom.name}
              >
                Delete class
              </button>
            </div>
          </form>
        </Modal>
      )}
      {editor && (
        <Modal
          title={draft ? "Edit requirement" : "Add requirement"}
          onClose={() => {
            if (!busy) setEditor(undefined);
          }}
        >
          <form
            className="form"
            onSubmit={(event) => {
              event.preventDefault();
              if (
                draft?.id &&
                !window.confirm("Apply changes to this requirement?")
              )
                return;
              const fields = Object.fromEntries(
                new FormData(event.currentTarget),
              );
              void change(
                "saveRequirement",
                { ...fields, requirementId: draft?.id },
                "Requirement saved.",
              );
            }}
          >
            <Field label="Title">
              <input
                autoFocus
                name="title"
                required
                maxLength={120}
                defaultValue={draft?.title}
              />
            </Field>
            <Field label="Instructions">
              <textarea
                name="description"
                maxLength={4000}
                rows={4}
                defaultValue={draft?.description}
              />
            </Field>
            <Field label="Priority">
              <select
                name="priority"
                defaultValue={draft?.priority ?? "Medium"}
              >
                <option>High</option>
                <option>Medium</option>
                <option>Low</option>
              </select>
            </Field>
            <div className="form-grid">
              <Field label="Type">
                <select name="kind" defaultValue={draft?.kind}>
                  {requirementTypes.map((type) => (
                    <option key={type}>{type}</option>
                  ))}
                </select>
              </Field>
              <Field label="Deadline">
                <input
                  type="date"
                  required
                  name="due"
                  defaultValue={draft?.due ?? dateKey()}
                />
              </Field>
            </div>
            {editorError && (
              <p className="error" role="alert">
                {editorError}
              </p>
            )}
            <div className="modal-actions">
              {draft && canManage && (
                <button
                  type="button"
                  className="btn danger"
                  disabled={busy || refreshing}
                  onClick={() => {
                    if (
                      !window.confirm(
                        `Delete "${draft.title}" for everyone in this class? Saved completion records for this task will also be removed.`,
                      )
                    )
                      return;
                    void change(
                      "deleteRequirement",
                      { requirementId: draft.id },
                      "Class task deleted.",
                    );
                  }}
                >
                  Delete task
                </button>
              )}
              <button className="btn primary" disabled={busy || refreshing}>
                {busy ? "Saving…" : "Save requirement"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
