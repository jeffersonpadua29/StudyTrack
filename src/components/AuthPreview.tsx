import { useRef } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Timer,
  Trophy,
  Users,
} from "lucide-react";
import type { ReactNode } from "react";
import BrandLogo from "./BrandLogo";

const features = [
  {
    icon: CalendarDays,
    title: "Personal study planner",
    description: "Schedule study sessions around assignments and exams.",
  },
  {
    icon: Users,
    title: "Private class spaces",
    description:
      "Find shared deadlines, notes, and announcements in one place.",
  },
  {
    icon: Timer,
    title: "Pomodoro focus timer",
    description:
      "Set a study timer and take short or long breaks between sessions.",
  },
  {
    icon: Trophy,
    title: "Class leaderboard",
    description: "Opt in to see how your on-time coursework adds up.",
  },
];

const previews = [
  {
    title: "Today",
    description: "See what’s due and what you’ve planned.",
    rows: [
      ["Due today", "Submit the interface proposal"],
      ["Tomorrow", "Review database normalization"],
      ["4:00 PM", "Study session"],
    ],
  },
  {
    title: "My classes",
    description: "Find shared work and see your own progress.",
    rows: [
      ["Web Development", "3 of 5 requirements complete"],
      ["Database Systems", "1 of 4 requirements complete"],
    ],
  },
  {
    title: "Study planner",
    description: "Make time for each assignment.",
    rows: [
      ["Monday, 4:00 PM", "Draft project wireframes"],
      ["Wednesday, 2:00 PM", "Practice SQL queries"],
      ["Friday, 3:30 PM", "Review before the quiz"],
    ],
  },
];

export default function AuthPreview({ brand }: { brand?: ReactNode }) {
  const track = useRef<HTMLDivElement>(null);
  function move(direction: number) {
    const element = track.current;
    if (element) element.scrollBy({ left: element.clientWidth * direction });
  }

  return (
    <aside className="auth-preview" aria-label="StudyTrack feature previews">
      <div className="auth-preview-brand">{brand ?? <BrandLogo />}</div>
      <div className="auth-intro">
        <h2>
          Plan your week.
          <br />
          Find your focus.
        </h2>
        <p>
          Keep track of your coursework, study alongside classmates, and see
          what you’ve finished.
        </p>
      </div>
      <ul
        className="auth-features"
        aria-label="What you can do with StudyTrack"
      >
        {features.map(({ icon: Icon, title, description }) => (
          <li key={title}>
            <span className="auth-feature-icon">
              <Icon size={20} aria-hidden="true" />
            </span>
            <div>
              <h3>{title}</h3>
              <p>{description}</p>
            </div>
          </li>
        ))}
      </ul>
      <div>
        <div className="auth-preview-heading">
          <h2>Preview your workspace</h2>
          <div className="auth-preview-controls">
            <button
              type="button"
              className="icon-btn"
              aria-label="Previous feature preview"
              onClick={() => move(-1)}
            >
              <ChevronLeft aria-hidden="true" size={20} />
            </button>
            <button
              type="button"
              className="icon-btn"
              aria-label="Next feature preview"
              onClick={() => move(1)}
            >
              <ChevronRight aria-hidden="true" size={20} />
            </button>
          </div>
        </div>
        <div
          className="auth-preview-track"
          ref={track}
          tabIndex={0}
          aria-label="Feature previews with sample coursework"
        >
          {previews.map((preview) => (
            <section
              className="auth-preview-slide"
              key={preview.title}
              aria-label={preview.title}
            >
              <h3>{preview.title}</h3>
              <p>{preview.description}</p>
              <dl>
                {preview.rows.map(([label, detail]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{detail}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </div>
    </aside>
  );
}
