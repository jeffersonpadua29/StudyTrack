import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Pause, Play } from "lucide-react";
import { readTheme } from "../lib/theme";

const previews = [
  {
    image: "overview",
    title: "See what’s due",
    description:
      "Check upcoming deadlines, task progress, and your next study session from the dashboard.",
    alt: "StudyTrack dashboard with a welcome illustration and task progress panel",
  },
  {
    image: "pip",
    title: "Study with Pip",
    description:
      "Ask your study pet to help you make a study plan, explain a topic, or quiz you one question at a time.",
    alt: "Pip’s chat with a study reminder and focus music controls",
  },
  {
    image: "companion",
    title: "Make Pip yours",
    description:
      "Pick an owl, cat, or dog and give your companion a name. It can remind you what’s due and keep you company while you study.",
    alt: "Study companion settings showing the character preview, name, and character picker",
  },
  {
    image: "classes",
    title: "Keep up with class",
    description:
      "Find shared assignments, class notes, and announcements in your class workspace.",
    alt: "Class cards with member roles and assignment progress",
  },
  {
    image: "planner",
    title: "Plan your week",
    description:
      "Set aside time for classes, assignments, and review sessions in your weekly planner.",
    alt: "Weekly planner showing scheduled study sessions",
  },
  {
    image: "focus",
    title: "Make time to focus",
    description:
      "Use the Pomodoro timer for focused study sessions with short and long breaks.",
    alt: "Focus timer with a 25-minute session and break controls",
  },
  {
    image: "tutor",
    title: "Get help with a lesson",
    description:
      "Ask the Gemini tutor to explain a topic, summarize notes, or create a practice quiz.",
    alt: "Gemini tutor with options to explain, summarize, or generate a quiz",
  },
  {
    image: "budget",
    title: "Track your budget",
    description:
      "Record income and expenses in Philippine pesos and check what’s left for the month.",
    alt: "Student budget showing income, expenses, monthly balance, and a transaction list",
  },
];

const slideCount = previews.length;
const track = [previews[slideCount - 1], ...previews, previews[0]];
const positionOf = (slide: number) =>
  ((slide - 1 + slideCount) % slideCount) + 1;

export default function AuthPreview() {
  const [slide, setSlide] = useState(1);
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [jumping, setJumping] = useState(false);
  const [reduced, setReduced] = useState(true);
  const [focused, setFocused] = useState(false);
  const [paused, setPaused] = useState(false);
  const pointer = useRef<{ id: number; start: number; width: number } | null>(
    null,
  );
  const selected = positionOf(slide);
  const feature = previews[selected - 1];
  const theme = readTheme();
  const previewDirectory = `${import.meta.env?.BASE_URL ?? "/"}previews/`;

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      setReduced(preference.matches);
      if (preference.matches) setSlide(positionOf);
    };
    sync();
    preference.addEventListener("change", sync);
    return () => preference.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (dragging || focused || paused || reduced) return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      setJumping(false);
      setSlide(selected + 1);
    }, 6200);
    return () => window.clearInterval(timer);
  }, [slide, selected, dragging, focused, paused, reduced]);

  function select(next: number) {
    setJumping(false);
    setSlide(reduced ? positionOf(next) : next);
  }

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0 || slide !== selected) return;
    pointer.current = {
      id: event.pointerId,
      start: event.clientX,
      width: event.currentTarget.clientWidth,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
  }

  function drag(event: PointerEvent<HTMLDivElement>) {
    const active = pointer.current;
    if (!active || active.id !== event.pointerId) return;
    setOffset(
      Math.max(
        -active.width,
        Math.min(active.width, event.clientX - active.start),
      ),
    );
  }

  function endDrag(event: PointerEvent<HTMLDivElement>, cancelled = false) {
    const active = pointer.current;
    if (!active || active.id !== event.pointerId) return;
    const distance = event.clientX - active.start;
    pointer.current = null;
    setDragging(false);
    setOffset(0);
    const threshold = Math.min(72, active.width * 0.18);
    if (!cancelled && Math.abs(distance) >= threshold)
      select(selected + (distance < 0 ? 1 : -1));
  }

  return (
    <aside className="auth-preview" aria-label="StudyTrack workspace preview">
      <div className="auth-intro">
        <h2>{feature.title}</h2>
        <p>{feature.description}</p>
      </div>
      <section
        className="auth-carousel"
        aria-label="Workspace screenshots"
        onFocus={() => setFocused(true)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget))
            setFocused(false);
        }}
      >
        <div
          className="auth-preview-frame"
          data-dragging={dragging}
          onPointerDown={startDrag}
          onPointerMove={drag}
          onPointerUp={endDrag}
          onPointerCancel={(event) => endDrag(event, true)}
          onLostPointerCapture={(event) => endDrag(event, true)}
        >
          <div
            className="auth-preview-track"
            data-instant={dragging || jumping}
            style={{
              transform: `translateX(calc(${-slide * 100}% + ${offset}px))`,
            }}
            onTransitionEnd={(event) => {
              if (event.propertyName !== "transform" || slide === selected)
                return;
              setJumping(true);
              setSlide(selected);
            }}
          >
            {track.map((preview, position) => (
              <figure
                className="auth-preview-slide"
                key={position}
                aria-hidden={position !== slide}
              >
                <picture>
                  {theme === "system" && (
                    <source
                      media="(prefers-color-scheme: dark)"
                      srcSet={`${previewDirectory}dark/${preview.image}.png`}
                    />
                  )}
                  <img
                    src={`${previewDirectory}${theme === "dark" ? "dark/" : ""}${preview.image}.png`}
                    width={1320}
                    height={822}
                    alt={preview.alt}
                    draggable={false}
                  />
                </picture>
              </figure>
            ))}
          </div>
        </div>
        <div
          className="auth-preview-dots"
          role="group"
          aria-label="Choose a preview"
        >
          {previews.map((preview, index) => (
            <button
              key={preview.image}
              type="button"
              aria-label={preview.title}
              aria-current={selected === index + 1 ? "true" : undefined}
              onClick={() => select(index + 1)}
            >
              <span />
            </button>
          ))}
          {!reduced && (
            <button
              className="auth-preview-toggle"
              type="button"
              aria-label={
                paused ? "Play feature previews" : "Pause feature previews"
              }
              onClick={() => setPaused((previous) => !previous)}
            >
              {paused ? (
                <Play size={14} aria-hidden="true" />
              ) : (
                <Pause size={14} aria-hidden="true" />
              )}
            </button>
          )}
        </div>
      </section>
    </aside>
  );
}
