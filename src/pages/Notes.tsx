import { useState } from "react";
import { Plus, ArrowUpRight, Pencil, Trash2 } from "lucide-react";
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
  Subject,
} from "../components/ui";
import type { Note } from "../types";
import { dateKey, displayDate } from "../lib/dates";
export default function Notes({ classId }: { classId?: string }) {
  const { data, update, toast } = useApp();
  const [q, setQ] = useState("");
  const [subject, setSubject] = useState("All subjects");
  const [editor, setEditor] = useState<Note | "new" | null>(null);
  const [view, setView] = useState<Note | null>(null);
  const [deleting, setDeleting] = useState(false);
  const filtered = data.notes.filter(
    (n) =>
      (!classId || n.classId === classId) &&
      (subject === "All subjects" || n.subject === subject) &&
      `${n.title} ${n.body} ${n.tags}`.toLowerCase().includes(q.toLowerCase()),
  );
  const current = editor && editor !== "new" ? editor : null;
  function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const subject = String(f.get("subject"));
    const note: Note = {
      id: current?.id || crypto.randomUUID(),
      title: String(f.get("title")).trim(),
      body: String(f.get("body")).trim(),
      subject,
      tags: String(f.get("tags")),
      link: String(f.get("link")),
      author: data.profile.name,
      date: dateKey(),
      classId: classId || data.classes.find((c) => c.name === subject)?.id,
    };
    if (!note.title || !note.body) return;
    update((d) => ({
      ...d,
      notes: current
        ? d.notes.map((n) => (n.id === note.id ? note : n))
        : [note, ...d.notes],
    }));
    setEditor(null);
    toast(current ? "Note updated." : "Note published.");
  }
  return (
    <>
      <PageHeading
        title={classId ? "Class notes" : "Shared notes"}
        description="Good ideas are even better when you share them."
      >
        <button className="btn primary" onClick={() => setEditor("new")}>
          <Icon icon={Plus} />
          Create note
        </button>
      </PageHeading>
      <div className="toolbar">
        <SearchInput
          value={q}
          onChange={setQ}
          placeholder="Search notes and topics..."
        />
        {!classId && (
          <select
            aria-label="Filter notes by subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
          >
            <option>All subjects</option>
            {data.classes.map((c) => (
              <option key={c.id}>{c.name}</option>
            ))}
          </select>
        )}
      </div>
      <div className="note-grid">
        {filtered.map((n) => (
          <article className="note-card" key={n.id}>
            <Subject name={n.subject} />
            <button
              className="note-title"
              onClick={() => {
                setView(n);
                setDeleting(false);
              }}
            >
              <h2>{n.title}</h2>
            </button>
            <p>{n.body}</p>
            <div className="tags">
              {n.tags
                .split(",")
                .filter(Boolean)
                .map((t) => (
                  <Badge key={t}>{t.trim()}</Badge>
                ))}
            </div>
            <footer>
              <Avatar name={n.author} />
              <span>
                {n.author}
                <small>{displayDate(n.date)}</small>
              </span>
              <button
                className="icon-btn"
                aria-label={`Read ${n.title}`}
                onClick={() => {
                  setView(n);
                  setDeleting(false);
                }}
              >
                <Icon icon={ArrowUpRight} />
              </button>
            </footer>
          </article>
        ))}
      </div>
      {!filtered.length && (
        <Empty
          title="A little knowledge goes a long way"
          description="Create the first note or try another search."
        />
      )}
      {editor && (
        <Modal
          title={current ? "Edit note" : "Share a note"}
          onClose={() => setEditor(null)}
        >
          <form className="form" onSubmit={save}>
            <Field label="Title">
              <input
                autoFocus
                name="title"
                required
                defaultValue={current?.title}
                maxLength={120}
              />
            </Field>
            <Field label="Subject">
              <select
                name="subject"
                defaultValue={
                  current?.subject ||
                  data.classes.find((c) => c.id === classId)?.name
                }
              >
                {data.classes
                  .filter((c) => !classId || c.id === classId)
                  .map((c) => (
                    <option key={c.id}>{c.name}</option>
                  ))}
              </select>
            </Field>
            <Field label="Your notes">
              <textarea
                name="body"
                rows={7}
                required
                defaultValue={current?.body}
              />
            </Field>
            <Field label="Topic tags" hint="Separate topics with commas.">
              <input
                name="tags"
                defaultValue={current?.tags}
                placeholder="Revision, CSS, Layout"
              />
            </Field>
            <Field label="Reference link (optional)">
              <input
                name="link"
                type="url"
                pattern="https?://.*"
                defaultValue={current?.link}
                placeholder="https://..."
              />
            </Field>
            <div className="modal-actions">
              <button
                className="btn"
                type="button"
                onClick={() => setEditor(null)}
              >
                Cancel
              </button>
              <button className="btn primary">
                {current ? "Save changes" : "Publish note"}
              </button>
            </div>
          </form>
        </Modal>
      )}
      {view && (
        <Modal title={view.title} onClose={() => setView(null)} wide>
          <div className="form">
            <Subject name={view.subject} />
            <p className="note-content">{view.body}</p>
            {/^https?:\/\//.test(view.link) && (
              <a
                href={view.link}
                target="_blank"
                rel="noreferrer"
                className="text-link"
              >
                Open reference
                <ArrowUpRight size={16} />
              </a>
            )}
            <p className="helper">
              Shared by {view.author} on {displayDate(view.date)}
            </p>
            {view.author === data.profile.name && (
              <div className="modal-actions">
                <button
                  className="btn danger"
                  onClick={() => setDeleting(true)}
                >
                  <Icon icon={Trash2} />
                  Delete
                </button>
                <button
                  className="btn"
                  onClick={() => {
                    setEditor(view);
                    setView(null);
                  }}
                >
                  <Icon icon={Pencil} />
                  Edit note
                </button>
              </div>
            )}
            {deleting && (
              <div className="error">
                Delete this note permanently from the demo?{" "}
                <button
                  className="text-link danger-text"
                  onClick={() => {
                    update((d) => ({
                      ...d,
                      notes: d.notes.filter((n) => n.id !== view.id),
                    }));
                    setView(null);
                    toast("Note deleted.");
                  }}
                >
                  Confirm deletion
                </button>
              </div>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
