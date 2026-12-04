import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Badge } from "./ui";

export default function ClassCard({
  id,
  name,
  role,
  description,
  members,
  complete,
  total,
  detail,
  action,
}: {
  id: string;
  name: string;
  role: string;
  description: string;
  members: number;
  complete: number;
  total: number;
  detail?: string;
  action?: ReactNode;
}) {
  const tone =
    Array.from(id).reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % 4;
  return (
    <article
      className="class-card class-directory-card clickable-card"
      data-tone={tone}
    >
      <div className="class-directory-title">
        <h2>
          <Link className="card-open-target" to={`/classes/${id}`}>
            {name}
          </Link>
        </h2>
        <Badge>{role === "Owner" ? "Admin" : role}</Badge>
      </div>
      {detail && <p>{detail}</p>}
      {description && <p>{description}</p>}
      <div className="class-directory-progress">
        {total > 0 ? (
          <>
            <progress
              max={total}
              value={complete}
              aria-label={`${name} progress`}
            />
            <strong>
              {complete} of {total} done
            </strong>
          </>
        ) : (
          <span>No requirements yet</span>
        )}
      </div>
      <footer>
        <span>
          {members} {members === 1 ? "member" : "members"}
        </span>
        {action && <div className="card-secondary-action">{action}</div>}
      </footer>
    </article>
  );
}
