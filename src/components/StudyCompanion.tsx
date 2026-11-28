import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useApp } from "../state/AppContext";

const spotifyLink =
  /https:\/\/open\.spotify\.com\/(track|playlist|album)\/([a-zA-Z0-9]{22})(?=[?\s#]|$)/;

export default function StudyCompanion() {
  const { data } = useApp();
  const { name, character } = data.companion ?? {
    name: "Pip",
    character: "owl",
  };
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [roam, setRoam] = useState(true);
  const [reply, setReply] = useState("");
  const [music, setMusic] = useState("");
  const drag = useRef({ x: 0, y: 0, left: 0, top: 0, moved: false });

  useEffect(() => {
    if (open || !roam) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const interval = window.setInterval(() => {
      if (!motion.matches)
        setPosition(({ x, y }) => ({ x: x === 0 ? -58 : 0, y }));
    }, 10000);
    return () => window.clearInterval(interval);
  }, [open, roam]);

  function talk(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const message = String(new FormData(form).get("message")).trim();
    if (!message) return;
    const link = message.match(spotifyLink);
    if (link) {
      setMusic(`${link[1]}/${link[2]}`);
      setReply(
        "I loaded your Spotify link. Press play on the player when you’re ready.",
      );
    } else if (/music|spotify|\bplay\b|tugtog/i.test(message)) {
      setReply(
        "Paste a Spotify track, album, or playlist link and I’ll load it for you.",
      );
    } else if (/focus|timer|pomodoro|study|aral/i.test(message)) {
      setReply(
        "Pick one task and start with a short study session. I can take you to the focus timer.",
      );
    } else {
      setReply(
        "Try asking me for a study tip, the focus timer, or some Spotify music.",
      );
    }
    form.reset();
  }

  return (
    <aside className="study-companion" aria-label="Study companion">
      <button
        type="button"
        className={roam ? "btn companion-pet roaming" : "btn companion-pet"}
        style={{ translate: `${position.x}px ${position.y}px` }}
        aria-expanded={open}
        aria-label={`Talk to ${name}`}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          drag.current = {
            x: event.clientX,
            y: event.clientY,
            left: position.x,
            top: position.y,
            moved: false,
          };
        }}
        onPointerMove={(event) => {
          if (!(event.buttons & 1)) return;
          const start = drag.current;
          const dx = event.clientX - start.x;
          const dy = event.clientY - start.y;
          if (!start.moved && Math.hypot(dx, dy) < 6) return;
          if (!event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.setPointerCapture(event.pointerId);
          }
          start.moved = true;
          setRoam(false);
          setPosition({
            x: Math.max(68 - window.innerWidth, Math.min(0, start.left + dx)),
            y: Math.max(74 - window.innerHeight, Math.min(0, start.top + dy)),
          });
        }}
        onClick={(event) => {
          if (event.detail === 0 || !drag.current.moved) setOpen(!open);
        }}
      >
        <span className="pet-art" data-character={character} aria-hidden="true">
          <span className="pet-face">
            <i />
            <i />
            <b />
          </span>
        </span>
      </button>
      {(open || music) && (
        <div className="companion-chat panel" hidden={!open}>
          <div className="companion-heading">
            <strong>{name}</strong>
            <button
              type="button"
              className="btn"
              onClick={() => {
                setOpen(false);
              }}
            >
              Close
            </button>
          </div>
          <p role="status">
            {reply || "Want a study tip or some music while you work?"}
          </p>
          <form className="form" onSubmit={talk}>
            <label htmlFor="companion-message">Message</label>
            <input
              id="companion-message"
              name="message"
              placeholder="Ask for music or paste a Spotify link"
              required
              maxLength={500}
            />
            <button className="btn primary">Send</button>
          </form>
          {music && (
            <iframe
              title="Spotify player"
              src={`https://open.spotify.com/embed/${music}`}
              height="152"
              allow="autoplay; encrypted-media; picture-in-picture"
            />
          )}
          <Link to="/support?tool=focus" onClick={() => setOpen(false)}>
            Open focus timer
          </Link>
          <Link
            to="/support?tool=wellbeing#companion"
            onClick={() => setOpen(false)}
          >
            Customize companion
          </Link>
          <label>
            <input
              type="checkbox"
              checked={roam}
              onChange={(event) => {
                setRoam(event.currentTarget.checked);
                setPosition({ x: 0, y: 0 });
              }}
            />{" "}
            Let my companion roam
          </label>
        </div>
      )}
    </aside>
  );
}
