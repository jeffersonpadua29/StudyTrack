import { readLessonFile } from "../services/lesson";
import { selectNoteHighlights } from "../lib/noteHighlights";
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
import { classAction, type ClassDirectory } from "../services/classes";
export default function Notes({ classId }: { classId?: string }) {
  const { data, update, toast, online } = useApp();
  const [draft, setDraft] = useState("");
  const [reading, setReading] = useState(false);
  const [importStatus, setImportStatus] = useState("");
  async function importPdf(file: File) {
    if (
      draft.trim() &&
      !window.confirm(
        "Replace the current note text with highlights from this PDF?",
      )
    )
      return;
    setReading(true);
    setImportStatus("");
    try {
      const highlights = selectNoteHighlights(await readLessonFile(file));
      if (!highlights.length)
        throw new Error(
          "No readable text found. Choose a PDF with selectable text.",
        );
      setDraft(highlights.map((line) => "- " + line).join("\n\n"));
      setImportStatus(
        "PDF highlights are ready. Review or edit them before saving.",
      );
    } catch (error) {
      setImportStatus(
        error instanceof Error ? error.message : "This PDF could not be read.",
      );
    } finally {
      setReading(false);
    }
  }
  const [q, setQ] = useState("");
  const [subject, setSubject] = useState("All subjects");
  const [editor, setEditor] = useState<Note | "new" | null>(null);
  const [view, setView] = useState<Note | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [sharing, setSharing] = useState<ClassDirectory["classes"]>();
  const [shareBusy, setShareBusy] = useState(false);
  const [shareError, setShareError] = useState("");
  const notes = data.notes.filter((note) =>
    classId ? note.classId === classId : !note.classId,
  );
  const filtered = notes.filter(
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
      classId,
    };
    if (!note.title || !note.body || reading) return;
    if (current && !window.confirm("Apply changes to this note?")) return;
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
        title={classId ? "Class notes" : "My Notes"}
        description={
          classId
            ? "Good ideas are even better when you share them."
            : "Your private notes and saved tutor results."
        }
      >
        <button
          className="btn primary"
          onClick={() => {
            setDraft("");
            setImportStatus("");
            setEditor("new");
          }}
        >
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
            {[
              ...new Set(notes.map((note) => note.subject).filter(Boolean)),
            ].map((name) => (
              <option key={name}>{name}</option>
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
                setSharing(undefined);
                setShareError("");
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
                  setSharing(undefined);
                  setShareError("");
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
          title={
            current
              ? "Edit note"
              : classId
                ? "Share a note"
                : "Create a private note"
          }
          onClose={() => {
            if (!reading) setEditor(null);
          }}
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
              {classId ? (
                <input
                  readOnly
                  name="subject"
                  value={
                    data.classes.find((item) => item.id === classId)?.name ??
                    current?.subject ??
                    ""
                  }
                />
              ) : (
                <input
                  name="subject"
                  maxLength={100}
                  defaultValue={current?.subject}
                />
              )}
            </Field>
            <Field
              label="Import PDF (optional)"
              hint="Generate editable notes from a PDF with selectable text."
            >
              <input
                type="file"
                accept=".pdf,application/pdf"
                disabled={reading}
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  event.currentTarget.value = "";
                  if (file) void importPdf(file);
                }}
              />
            </Field>
            <p role="status">{reading ? "Reading PDF..." : importStatus}</p>
            <Field label="Your notes">
              <textarea
                name="body"
                rows={7}
                required
                readOnly={reading}
                value={draft}
                onChange={(event) => setDraft(event.currentTarget.value)}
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
                disabled={reading}
                onClick={() => setEditor(null)}
              >
                Cancel
              </button>
              <button className="btn primary" disabled={reading}>
                {current
                  ? "Save changes"
                  : classId
                    ? "Publish note"
                    : "Save note"}
              </button>
            </div>
          </form>
        </Modal>
      )}
      {view && (
        <Modal
          title={view.title}
          onClose={() => {
            if (!shareBusy) setView(null);
          }}
          wide
        >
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
              {classId ? "Shared" : "Saved"} by {view.author} on{" "}
              {displayDate(view.date)}
            </p>
            {view.author === data.profile.name && (
              <div className="modal-actions">
                {online && !classId && !sharing && (
                  <button
                    className="btn"
                    disabled={shareBusy}
                    onClick={async () => {
                      setShareBusy(true);
                      setShareError("");
                      try {
                        setSharing(
                          (await classAction<ClassDirectory>("list")).classes,
                        );
                      } catch (failure) {
                        setShareError(
                          failure instanceof Error
                            ? failure.message
                            : "Class list unavailable.",
                        );
                      } finally {
                        setShareBusy(false);
                      }
                    }}
                  >
                    Share to a class
                  </button>
                )}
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
                    setDraft(view.body);
                    setImportStatus("");
                    setEditor(view);
                    setView(null);
                  }}
                >
                  <Icon icon={Pencil} />
                  Edit note
                </button>
              </div>
            )}
            {sharing &&
              (sharing.length ? (
                <form
                  className="form"
                  onSubmit={async (event) => {
                    event.preventDefault();
                    const selected = String(
                      new FormData(event.currentTarget).get("classId"),
                    );
                    if (!selected) return;
                    setShareBusy(true);
                    setShareError("");
                    try {
                      await classAction("savePost", {
                        classId: selected,
                        kind: "note",
                        title: view.title,
                        body: view.body,
                        topic: view.subject,
                        link: view.link,
                      });
                      setSharing(undefined);
                      toast("A copy of your note was shared with the class.");
                    } catch (failure) {
                      setShareError(
                        failure instanceof Error
                          ? failure.message
                          : "The note could not be shared.",
                      );
                    } finally {
                      setShareBusy(false);
                    }
                  }}
                >
                  <Field
                    label="Class"
                    hint="Share a copy with approved members. Your private note stays in My Notes."
                  >
                    <select name="classId" required defaultValue="">
                      <option value="">Choose a class</option>
                      {sharing.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <div className="modal-actions">
                    <button
                      className="btn"
                      type="button"
                      disabled={shareBusy}
                      onClick={() => setSharing(undefined)}
                    >
                      Cancel
                    </button>
                    <button className="btn primary" disabled={shareBusy}>
                      Share note
                    </button>
                  </div>
                </form>
              ) : (
                <p>No shared classes available yet.</p>
              ))}
            {shareError && (
              <p className="error" role="alert">
                {shareError}
              </p>
            )}
            {deleting && (
              <div className="error">
                Delete this note permanently?{" "}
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
