import { useEffect, useState } from "react";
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
    image: "overview",
    title: "Overview",
    description: "See upcoming deadlines and personal progress.",
  },
  {
    image: "classes",
    title: "My classes",
    description: "Find your private class spaces and shared coursework.",
  },
  {
    image: "planner",
    title: "Study planner",
    description: "See your study sessions on a weekly calendar.",
  },
  {
    image: "focus",
    title: "Focus timer",
    description: "Alternate focused study with short and long breaks.",
  },
];

export default function AuthPreview({ brand }: { brand?: ReactNode }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [reduced, setReduced] = useState(true);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(preference.matches);
    sync();
    preference.addEventListener("change", sync);
    return () => preference.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (paused || hovered || focused || reduced) return;
    const timer = window.setTimeout(() => {
      setIndex((current) => (current + 1) % previews.length);
    }, 6500);
    return () => window.clearTimeout(timer);
  }, [index, paused, hovered, focused, reduced]);

  function move(direction: number) {
    setIndex(
      (current) => (current + direction + previews.length) % previews.length,
    );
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
      <section
        aria-label="Workspace screenshots"
        onPointerEnter={(event) => {
          if (event.pointerType === "mouse") setHovered(true);
        }}
        onPointerLeave={() => setHovered(false)}
        onFocus={() => setFocused(true)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget))
            setFocused(false);
        }}
      >
        <div className="auth-preview-heading">
          <h2>Preview your workspace</h2>
          <div className="auth-preview-controls">
            {!reduced && (
              <button
                type="button"
                className="btn"
                onClick={() => setPaused(!paused)}
              >
                {paused ? "Resume" : "Pause"}
              </button>
            )}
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
        <div className="auth-preview-frame">
          <div
            className="auth-preview-track"
            style={{ transform: `translateX(-${index * 100}%)` }}
          >
            {previews.map((preview, position) => (
              <figure
                className="auth-preview-slide"
                key={preview.image}
                aria-hidden={position !== index}
              >
                <img
                    src={`${import.meta.env?.BASE_URL ?? "/"}previews/${preview.image}.png`}
                  width={1120}
                  height={700}
                  alt={preview.description}
                />
                <figcaption>{preview.title}</figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>
    </aside>
  );
}
