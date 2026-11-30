import { Cat, Dog, Music2, Timer, X } from "lucide-react";
import { dateKey, displayDate } from "../lib/dates";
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
  const [ambient, setAmbient] = useState(false);
  const [bubble, setBubble] = useState("");
  const [reminders, setReminders] = useState(true);
  const player = useRef<HTMLAudioElement>(null);
  const today = dateKey();
  const deadline = data.tasks
    .filter((task) => task.due && task.status !== "Completed")
    .sort((a, b) => a.due.localeCompare(b.due))[0];
  const session = data.sessions
    .filter((item) => item.date >= today)
    .sort((a, b) =>
      `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`),
    )[0];
  const taskReminder = deadline
    ? `${deadline.title} ${deadline.due < today ? "was due" : "is due"} ${deadline.due === today ? "today" : displayDate(deadline.due)}.`
    : "You have no pending tasks with due dates.";
  const scheduleReminder = session
    ? `Next study session: ${session.title} on ${displayDate(session.date)} at ${session.time}.`
    : "Your upcoming study schedule is clear.";

  useEffect(() => {
    if (!reminders || open) return;
    let hide: number | undefined;
    let next: number;
    let previous = -1;
    const messages = [
      taskReminder,
      scheduleReminder,
      "A short stretch break can help you reset.",
    ];
    function schedule(delay: number) {
      next = window.setTimeout(() => {
        if (!document.hidden) {
          previous =
            (previous + 1 + Math.floor(Math.random() * (messages.length - 1))) %
            messages.length;
          setBubble(messages[previous]);
          hide = window.setTimeout(() => setBubble(""), 8500);
        }
        schedule(45000 + Math.random() * 45000);
      }, delay);
    }
    schedule(16000 + Math.random() * 14000);
    return () => {
      clearTimeout(next);
      clearTimeout(hide);
    };
  }, [open, reminders, taskReminder, scheduleReminder]);

  useEffect(() => {
    function fitViewport() {
      setPosition(({ x, y }) => ({
        x: Math.max(68 - window.innerWidth, Math.min(0, x)),
        y: Math.max(130 - window.innerHeight, Math.min(0, y)),
      }));
    }
    window.addEventListener("resize", fitViewport);
    return () => window.removeEventListener("resize", fitViewport);
  }, []);

  function playFocus() {
    if (!player.current) return;
    setMusic("");
    void player.current
      .play()
      .catch(() =>
        setReply(
          "Playback could not start. Select Play focus sounds to try again.",
        ),
      );
  }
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
    if (/stop|pause/i.test(message) && /music|sound|spotify/i.test(message)) {
      player.current?.pause();
      setMusic("");
      setReply("Music paused.");
    } else if (link) {
      player.current?.pause();
      setMusic(`${link[1]}/${link[2]}`);
      setReply(
        "I loaded your Spotify link. Press play on the player when you’re ready.",
      );
    } else if (/music|spotify|\bplay\b|tugtog/i.test(message)) {
      setReply(
        "Playing the built-in focus sounds. You can also paste a Spotify link.",
      );
      playFocus();
    } else if (/deadline|due|task|remind/i.test(message)) {
      setReply(taskReminder);
    } else if (/schedule|session|calendar/i.test(message)) {
      setReply(scheduleReminder);
    } else if (/focus|timer|pomodoro|study|aral/i.test(message)) {
      setReply(
        "Pick one task and start with a short study session. I can take you to the focus timer.",
      );
    } else {
      setReply(
        "Try asking what is due, when your next session is, or for music.",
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
            y: Math.max(130 - window.innerHeight, Math.min(0, start.top + dy)),
          });
        }}
        onClick={(event) => {
          if (event.detail === 0 || !drag.current.moved) setOpen(!open);
        }}
      >
        {character === "owl" ? (
          <svg viewBox="0 0 48 48" width="39" height="39" aria-hidden="true">
            <path
              d="M8 18 9 6l11 5h8l11-5 1 12v10a16 16 0 0 1-32 0Z"
              fill="#7165aa"
            />
            <path
              d="M10 27c-7 1-5 12 3 11M38 27c7 1 5 12-3 11"
              stroke="#a69be0"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <circle cx="17" cy="22" r="7" fill="#f9f4ff" />
            <circle cx="31" cy="22" r="7" fill="#f9f4ff" />
            <circle cx="18" cy="22" r="2.5" fill="#24213a" />
            <circle cx="30" cy="22" r="2.5" fill="#24213a" />
            <path d="M20 27h8l-4 5Z" fill="#ffc371" />
            <path
              d="M18 41v3m12-3v3"
              stroke="#ffc371"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </svg>
        ) : character === "cat" ? (
          <Cat aria-hidden="true" size={30} />
        ) : (
          <Dog aria-hidden="true" size={30} />
        )}
      </button>
      <audio
        ref={player}
        src={`${import.meta.env?.BASE_URL ?? "/"}pip-focus.wav`}
        loop
        preload="none"
        onPlay={() => setAmbient(true)}
        onPause={() => setAmbient(false)}
      />
      {!open && reminders && bubble && (
        <div className="companion-bubble">
          <span>{bubble}</span>
          <button
            type="button"
            className="icon-btn"
            aria-label="Dismiss reminder"
            onClick={() => setBubble("")}
          >
            <X size={15} />
          </button>
        </div>
      )}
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
          <div className="row wrap">
            <button
              className="btn small"
              type="button"
              onClick={() => {
                if (ambient) player.current?.pause();
                else {
                  setReply("Playing focus sounds.");
                  playFocus();
                }
              }}
            >
              <Music2 size={16} />{" "}
              {ambient ? "Pause sounds" : "Play focus sounds"}
            </button>
            <Link
              className="btn small"
              to="/support?tool=focus"
              onClick={() => setOpen(false)}
            >
              <Timer size={16} /> Focus timer
            </Link>
          </div>
          <form className="form" onSubmit={talk}>
            <label htmlFor="companion-message">Message</label>
            <input
              id="companion-message"
              name="message"
              placeholder="Try next session or play music"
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
          <Link
            to="/support?tool=wellbeing#companion"
            onClick={() => setOpen(false)}
          >
            Customize companion
          </Link>
          <label>
            <input
              type="checkbox"
              checked={reminders}
              onChange={(event) => {
                setReminders(event.currentTarget.checked);
                setBubble("");
              }}
            />{" "}
            Show study reminders
          </label>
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
