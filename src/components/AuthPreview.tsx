import { useEffect, useRef, useState, type PointerEvent } from "react";

const previews = [
  {
    image: "overview",
    title: "Overview",
    description: "See upcoming deadlines and personal progress.",
  },
  {
    image: "classes",
    title: "My classes",
    description:
      "Find private class spaces, shared coursework, and class leaderboards.",
  },
  {
    image: "planner",
    title: "Study planner",
    description: "See your study sessions on a weekly calendar.",
  },
  {
    image: "focus",
    title: "Pomodoro focus timer",
    description: "Alternate focused study with short and long breaks.",
  },
];

const slideCount = previews.length;
const track = [previews[slideCount - 1], ...previews, previews[0]];
const positionOf = (slide: number) =>
  ((slide - 1 + slideCount) % slideCount) + 1;

export default function AuthPreview({
  mode = "login",
}: {
  mode?: "login" | "register" | "reset";
}) {
  const [slide, setSlide] = useState(1);
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [jumping, setJumping] = useState(false);
  const [reduced, setReduced] = useState(true);
  const [focused, setFocused] = useState(false);
  const pointer = useRef<{ id: number; start: number; width: number } | null>(
    null,
  );
  const selected = positionOf(slide);
  const heading = {
    login: "Welcome back!",
    register: "Make time for what matters.",
    reset: "Get back to your study plan.",
  }[mode];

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
    if (dragging || focused || reduced) return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      setJumping(false);
      setSlide(selected + 1);
    }, 6200);
    return () => window.clearInterval(timer);
  }, [slide, selected, dragging, focused, reduced]);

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
        <h2>{heading}</h2>
        <p className="auth-preview-subtitle">
          {mode === "login"
            ? "Sign in to your StudyTrack workspace."
            : mode === "register"
              ? "Set up your StudyTrack workspace."
              : "Reset your StudyTrack password."}
        </p>
        <p>
          Plan your week, keep up with your classes, and find time to focus.
        </p>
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
                <img
                  src={`${import.meta.env?.BASE_URL ?? "/"}previews/${preview.image}.png`}
                  width={1120}
                  height={700}
                  alt={preview.description}
                  draggable={false}
                />
                <figcaption>{preview.title}</figcaption>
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
        </div>
      </section>
    </aside>
  );
}
