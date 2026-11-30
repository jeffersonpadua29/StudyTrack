import { useState } from "react";
import { Badge, Empty, Field, Modal, SearchInput } from "../components/ui";
import { displayDate } from "../lib/dates";
import type { ClassPost } from "../services/classes";

export default function ClassPosts({
  kind,
  posts,
  canManage,
  busy,
  change,
  error,
}: {
  kind: ClassPost["kind"];
  posts: ClassPost[];
  canManage: boolean;
  busy: boolean;
  change: (action: string, fields: object, message: string) => Promise<boolean>;
  error: string;
}) {
  const [query, setQuery] = useState("");
  const [editor, setEditor] = useState<ClassPost | "new">();
  const [removing, setRemoving] = useState<ClassPost>();
  const note = kind === "note";
  const label = note ? "note" : "announcement";
  const draft = editor !== "new" ? editor : undefined;
  const visible = posts.filter(
    (item) =>
      item.kind === kind &&
      `${item.title} ${item.topic} ${item.body}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );

  return (
    <>
      <div className="section-heading">
        <div>
          <h2>{note ? "Shared notes" : "Class announcements"}</h2>
          <p>
            {note
              ? "Notes and references for members of this class."
              : "Updates from class admins and moderators."}
          </p>
        </div>
        {(note || canManage) && (
          <button className="btn primary" onClick={() => setEditor("new")}>
            Post {label}
          </button>
        )}
      </div>
      <div className="toolbar">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder={
            note ? "Search class notes..." : "Search announcements..."
          }
        />
      </div>
      {!visible.length && (
        <Empty
          title={`No ${label}s found`}
          description={
            query
              ? "Try another keyword or topic."
              : `New ${label}s will appear here.`
          }
        />
      )}
      {visible.map((post) => (
        <article className="panel announcement" key={post.id}>
          <div className="row between wrap">
            <div className="row wrap">
              {post.pinned && <Badge tone="amber">Pinned</Badge>}
              {post.topic && <Badge>{post.topic}</Badge>}
            </div>
            {post.canEdit && (
              <div className="row wrap">
                <button className="btn small" onClick={() => setEditor(post)}>
                  Edit {label}
                </button>
                <button className="btn small" onClick={() => setRemoving(post)}>
                  Delete {label}
                </button>
              </div>
            )}
          </div>
          <h3>{post.title}</h3>
          <p className="student-output">{post.body}</p>
          {post.link && (
            <a
              className="text-link"
              href={post.link}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open reference
            </a>
          )}
          <footer>
            {post.author} ·{" "}
            <time dateTime={post.date}>{displayDate(post.date)}</time>
          </footer>
        </article>
      ))}
      {editor && (
        <Modal
          title={draft ? `Edit ${label}` : `Post ${label}`}
          onClose={() => {
            if (!busy) setEditor(undefined);
          }}
        >
          <form
            className="form"
            onSubmit={async (event) => {
              event.preventDefault();
              if (
                draft?.id &&
                !window.confirm("Apply changes to this class post?")
              )
                return;
              const fields = new FormData(event.currentTarget);
              if (
                await change(
                  "savePost",
                  {
                    ...Object.fromEntries(fields),
                    kind,
                    postId: draft?.id,
                    pinned: fields.has("pinned"),
                  },
                  note ? "Note shared." : "Announcement saved.",
                )
              )
                setEditor(undefined);
            }}
          >
            <Field label="Title">
              <input
                required
                autoFocus
                name="title"
                maxLength={120}
                defaultValue={draft?.title}
              />
            </Field>
            {note && (
              <Field label="Topic (optional)">
                <input
                  name="topic"
                  maxLength={100}
                  defaultValue={draft?.topic}
                />
              </Field>
            )}
            <Field label={note ? "Note" : "Announcement"}>
              <textarea
                required
                rows={6}
                name="body"
                maxLength={4000}
                defaultValue={draft?.body}
              />
            </Field>
            {note ? (
              <Field label="Reference link (optional)">
                <input
                  name="link"
                  type="url"
                  maxLength={500}
                  defaultValue={draft?.link}
                />
              </Field>
            ) : (
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  name="pinned"
                  defaultChecked={draft?.pinned}
                />{" "}
                Pin to the class
              </label>
            )}
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <div className="modal-actions">
              <button className="btn primary" disabled={busy}>
                Save {label}
              </button>
            </div>
          </form>
        </Modal>
      )}
      {removing && (
        <Modal
          title={`Delete this ${label}?`}
          onClose={() => {
            if (!busy) setRemoving(undefined);
          }}
        >
          <div className="form">
            <p>{removing.title} will be removed for all class members.</p>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <div className="modal-actions">
              <button
                className="btn"
                onClick={() => setRemoving(undefined)}
                disabled={busy}
              >
                Cancel
              </button>
              <button
                className="btn danger"
                disabled={busy}
                onClick={async () => {
                  if (
                    await change(
                      "deletePost",
                      { kind, postId: removing.id },
                      "Post deleted.",
                    )
                  )
                    setRemoving(undefined);
                }}
              >
                Delete {label}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
