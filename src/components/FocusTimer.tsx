import { Link, useSearchParams } from "react-router-dom";
import { Maximize2, Timer } from "lucide-react";
import { dateKey } from "../lib/dates";
import { useApp } from "../state/AppContext";
import { Modal } from "./ui";
import { useEffect, useRef, useState } from "react";

const modes = ["Focus", "Short break", "Long break"] as const;
type Mode = (typeof modes)[number];
const defaults = { Focus: 25, "Short break": 5, "Long break": 15 };

export default function FocusTimer() {
  const { data } = useApp();
  const [params] = useSearchParams();
  const [immersive, setImmersive] = useState(false);
  const pausedMillis = useRef<number>(0);
  const session = data.sessions.find((item) => item.id === params.get("session"));
  const todaySessions = data.sessions.filter((item) => item.date === dateKey());
  const [mode, setMode] = useState<Mode>("Focus");
  const [minutes, setMinutes] = useState(defaults);
  const [remaining, setRemaining] = useState(defaults.Focus * 60);
  const [endAt, setEndAt] = useState<number>();
  const [cycles, setCycles] = useState(0);
  const [autoStart, setAutoStart] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (endAt === undefined) return;
    const deadline = endAt;
    function tick() {
      const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemaining(seconds);
      if (seconds > 0) return;

      const finished = cycles + Number(mode === "Focus");
      const next =
        mode === "Focus"
          ? finished % 4 === 0
            ? "Long break"
            : "Short break"
          : "Focus";
      pausedMillis.current = 0;
      setCycles(finished);
      setMode(next);
      setRemaining(minutes[next] * 60);
      setEndAt(autoStart ? Date.now() + minutes[next] * 60_000 : undefined);
      setNotice(
        `${mode} finished. ${next} ${autoStart ? "started" : "is ready"}.`,
      );
    }
    const interval = window.setInterval(tick, 250);
    return () => window.clearInterval(interval);
  }, [autoStart, cycles, endAt, minutes, mode]);

  function select(next: Mode) {
    pausedMillis.current = 0;
    setMode(next);
    setEndAt(undefined);
    setRemaining(minutes[next] * 60);
    setNotice("");
  }

  function adjust(amount: number) {
    pausedMillis.current = 0;
    const duration = Math.max(1, Math.min(90, minutes[mode] + amount));
    setMinutes({ ...minutes, [mode]: duration });
    setRemaining(duration * 60);
  }

  function toggle() {
    if (endAt === undefined) {
      setEndAt(Date.now() + (pausedMillis.current || remaining * 1000));
    } else {
      pausedMillis.current = Math.max(0, endAt - Date.now());
      if (!pausedMillis.current) return;
      setRemaining(Math.ceil(pausedMillis.current / 1000));
      setEndAt(undefined);
    }
    setNotice("");
  }

  const time = [Math.floor(remaining / 60), remaining % 60]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");

  const controls = (
    <section className={`focus-studio ${immersive ? "" : "panel"}`} aria-label="Pomodoro controls">
      {!immersive && <div className="focus-studio-heading">
        <h2><Timer aria-hidden="true" size={21} /> Focus timer</h2>
        <button type="button" className="btn" onClick={() => setImmersive(true)}>
          <Maximize2 aria-hidden="true" size={16} /> Enter focus mode
        </button>
      </div>}
      {session ? <p className="focus-session"><strong>{session.title}</strong> ? {session.subject}</p> :
        !immersive && todaySessions.length > 0 && (
          <div className="focus-session">Today?s sessions
            <ul>{todaySessions.map((item) => (
              <li key={item.id}><Link className="text-link" to={`?tool=focus&session=${encodeURIComponent(item.id)}`}>{item.title}</Link></li>
            ))}</ul>
          </div>
        )}
      <div className="focus-actions" role="group" aria-label="Timer mode">
        {modes.map((option) => (
          <button
            key={option}
            type="button"
            className={mode === option ? "btn primary" : "btn"}
            aria-pressed={mode === option}
            onClick={() => select(option)}
          >
            {option}
          </button>
        ))}
      </div>
      <div className={`focus-clock ${notice ? "focus-clock-finished" : ""}`}>
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle className="focus-ring-track" cx="60" cy="60" r="55" />
          <circle className="focus-ring-fill" cx="60" cy="60" r="55" pathLength="100"
            strokeDasharray="100" strokeDashoffset={100 * (1 - remaining / (minutes[mode] * 60))} />
        </svg>
        <span role="timer" aria-label="Time remaining">
          {time}
        </span>
        <small>{mode}</small>
      </div>
      <div className="focus-actions" role="group" aria-label="Timer duration">
        <button
          type="button"
          className="btn"
          aria-label="Subtract one minute"
          disabled={endAt !== undefined || minutes[mode] <= 1}
          onClick={() => adjust(-1)}
        >
          −
        </button>
        <span>{minutes[mode]} min</span>
        <button
          type="button"
          className="btn"
          aria-label="Add one minute"
          disabled={endAt !== undefined || minutes[mode] >= 90}
          onClick={() => adjust(1)}
        >
          +
        </button>
      </div>
      <div className="focus-actions">
        <button type="button" className="btn primary" onClick={toggle}>
          {endAt !== undefined ? "Pause timer" : pausedMillis.current ? "Resume timer" : "Start timer"}
        </button>
        <button type="button" className="btn" onClick={() => select(mode)}>
          Reset
        </button>
      </div>
      <label className="focus-autostart">
        <input
          type="checkbox"
          checked={autoStart}
          onChange={(event) => setAutoStart(event.currentTarget.checked)}
        />
        Auto-start the next timer
      </label>
      <p className="focus-result" role="status">{notice}</p>
      {cycles > 0 && <p>{cycles} focus {cycles === 1 ? "session" : "sessions"} completed</p>}
      {immersive && <button className="btn" onClick={() => setImmersive(false)}>Exit focus mode</button>}
    </section>
  );

  return immersive ? (
    <Modal title="Focus mode" wide onClose={() => setImmersive(false)}>{controls}</Modal>
  ) : controls;
}
