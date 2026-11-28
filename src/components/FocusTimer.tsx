import { useEffect, useState } from "react";

const modes = ["Focus", "Short break", "Long break"] as const;
type Mode = (typeof modes)[number];
const defaults = { Focus: 25, "Short break": 5, "Long break": 15 };

export default function FocusTimer() {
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
    setMode(next);
    setEndAt(undefined);
    setRemaining(minutes[next] * 60);
    setNotice("");
  }

  function adjust(amount: number) {
    const duration = Math.max(1, Math.min(90, minutes[mode] + amount));
    setMinutes({ ...minutes, [mode]: duration });
    setRemaining(duration * 60);
  }

  function toggle() {
    if (endAt === undefined) {
      setEndAt(Date.now() + remaining * 1000);
    } else {
      setRemaining(Math.max(1, Math.ceil((endAt - Date.now()) / 1000)));
      setEndAt(undefined);
    }
    setNotice("");
  }

  const time = [Math.floor(remaining / 60), remaining % 60]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");

  return (
    <section className="panel focus-studio" aria-labelledby="focus-heading">
      <h2 id="focus-heading">Focus timer</h2>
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
      <div className="focus-clock">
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
          {endAt === undefined ? "Start timer" : "Pause timer"}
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
      <p role="status">{notice}</p>
    </section>
  );
}
