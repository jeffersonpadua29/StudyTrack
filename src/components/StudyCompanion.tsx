import { Cat, Dog, Headphones, Send, Timer, X } from "lucide-react";
import { dateKey, displayDate } from "../lib/dates";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useApp } from "../state/AppContext";

import { invokeAccountFunction } from "../services/cloud";
import { generateCompanionReply, type CompanionTurn } from "../services/lesson";

type Track = { id: string; title: string };
type Message = { text: string; from: "student" | "pip" };

const studyPrompts = [
  ["Study plan", "Help me make a study plan."],
  ["Quiz me", "Quiz me one question at a time."],
  ["Explain a topic", "Help me understand a difficult topic."],
] as const;

const videoLink =
  /https:\/\/(?:www\.|music\.)?(?:youtube\.com\/(?:watch\?[^\s]*?v=|shorts\/)|youtu\.be\/)([\w-]{11})(?![\w-])/i;

export default function StudyCompanion() {
  const { data, online } = useApp();
  const { name, character } = data.companion ?? {
    name: "Pip",
    character: "owl",
  };
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [roam, setRoam] = useState(true);
  const [messages, setMessages] = useState<Message[]>([]);
  const [music, setMusic] = useState<Track>();
  const [tracks, setTracks] = useState<Track[]>([]);
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [replying, setReplying] = useState(false);
  const [audioError, setAudioError] = useState(false);
  const [searchUnavailable, setSearchUnavailable] = useState(false);
  const chatLog = useRef<HTMLDivElement>(null);
  const chatHistory = useRef<CompanionTurn[]>([]);
  const listening = Boolean(music);
  function setReply(text: string) {
    setMessages((previous) => [...previous.slice(-39), { text, from: "pip" }]);
  }
  useEffect(() => {
    if (open && chatLog.current)
      chatLog.current.scrollTop = chatLog.current.scrollHeight;
  }, [messages, open, replying, searching]);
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

  async function playFocus() {
    if (!player.current) return;
    try {
      await player.current.play();
      setReply("I put on our focus music.");
    } catch {
      setAudioError(true);
    }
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

  function openTrack(track: Track) {
    player.current?.pause();
    setMusic(track);
    setReply("Your player is below. Press play to listen here.");
  }

  async function findSong(requested: string) {
    setMusic(undefined);
    player.current?.pause();
    setTracks([]);
    setQuery(requested);
    setSearchUnavailable(false);
    if (!online) {
      setSearchUnavailable(true);
      setReply("Paste the song's YouTube video link and I can play it here.");
      return;
    }
    setSearching(true);
    try {
      const result = await invokeAccountFunction<{ tracks: Track[] }>(
        "study-music",
        { query: requested },
      );
      const valid = result.tracks.filter((track) =>
        /^[\w-]{11}$/.test(track.id),
      );
      setTracks(valid);
      if (valid.length) {
        openTrack(valid[0]);
        if (valid.length > 1)
          setReply("Other versions are available below the player.");
      } else {
        setSearchUnavailable(true);
        setReply(
          "No playable version came back. Paste the YouTube video link to open it here.",
        );
      }
    } catch {
      setSearchUnavailable(true);
      setReply(
        "Song search is unavailable. Paste the YouTube video link to open it here.",
      );
    } finally {
      setSearching(false);
    }
  }

  function talk(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const message = String(new FormData(form).get("message")).trim();
    if (!message || searching || replying) return;
    form.reset();
    void sendMessage(message);
  }

  async function sendMessage(message: string) {
    if (searching || replying) return;
    setMessages((previous) => [
      ...previous.slice(-39),
      { text: message, from: "student" },
    ]);
    const link = message.match(videoLink);
    const song = message
      .match(/^(?:please\s+)?(?:play|tugtog)\s+(.+)/i)?.[1]
      ?.trim();
    if (/^(stop|pause)(?:\s+(?:music|sounds?|playback))?$/i.test(message)) {
      player.current?.pause();
      setMusic(undefined);
      setReply("Music stopped.");
    } else if (link) {
      setSearchUnavailable(false);
      openTrack({ id: link[1], title: "YouTube video" });
    } else if (
      /\bplay\s+(?:it|that|the song)\b|\bplay\s+(?:it\s+)?her(?:e)?\b/i.test(
        message,
      )
    ) {
      if (music) setReply("Press play on the video below to listen here.");
      else if (query) await findSong(query);
      else setReply("Which song should I play? Tell me its title and artist.");
    } else if (
      !online &&
      song &&
      !/^(?:some\s+)?(?:music|(?:built-in\s+)?focus (?:sounds?|music))$/i.test(
        song,
      )
    ) {
      await findSong(song.slice(0, 150));
    } else if (
      /^(?:(?:please\s+)?(?:play|tugtog)\s+)?(?:some\s+)?(?:music|(?:built-in\s+)?focus (?:music|sounds?))$/i.test(
        message,
      )
    ) {
      await playFocus();
    } else if (
      /^(?:tasks?|deadlines?|reminders?|what(?:'s| is) due(?: today)?|what(?:'s| is) my next deadline)[?.!]*$/i.test(
        message,
      )
    ) {
      setReply(taskReminder);
    } else if (
      /^(?:schedule|calendar|next (?:study )?session|what(?:'s| is) my next (?:study )?session)[?.!]*$/i.test(
        message,
      )
    ) {
      setReply(scheduleReminder);
    } else if (/^(?:focus timer|timer|pomodoro)[?.!]*$/i.test(message)) {
      setReply(
        "Pick one task and start with a short study session. The focus timer is ready when you are.",
      );
    } else if (/^(hi|hello|hey)[!.?]*$/i.test(message)) {
      setReply("Hey! What are we working on today?");
    } else if (/^(?:thanks|thank you)[!.?]*$/i.test(message)) {
      setReply("Anytime. I'm right here if you need me.");
    } else if (online) {
      setReplying(true);
      try {
        const reply = await generateCompanionReply(
          message,
          chatHistory.current,
        );
        if (reply.songQuery) {
          setReplying(false);
          await findSong(reply.songQuery);
        } else {
          chatHistory.current = [
            ...chatHistory.current.slice(-2),
            { message, answer: reply.answer.slice(0, 1600) },
          ];
          setReply(reply.answer);
        }
      } catch (error) {
        if (song) {
          setReplying(false);
          await findSong(song.slice(0, 150));
        } else {
          setReply(
            error instanceof Error
              ? error.message
              : "Gemini couldn't reply. Try again.",
          );
        }
      } finally {
        setReplying(false);
      }
    } else {
      setReply(
        "Sign in for Gemini study help. You can still ask what is due or play the built-in focus music.",
      );
    }
  }

  return (
    <aside className="study-companion" aria-label="Study companion">
      <button
        type="button"
        className={roam ? "btn companion-pet roaming" : "btn companion-pet"}
        style={{ translate: `${position.x}px ${position.y}px` }}
        data-listening={ambient || listening}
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
        {(ambient || listening) && (
          <span className="companion-headphones" aria-hidden="true">
            <Headphones size={16} />
          </span>
        )}
      </button>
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
      <section
        className="companion-chat panel"
        hidden={!open}
        aria-label={`Chat with ${name}`}
      >
        <header className="companion-heading">
          <span className="companion-avatar">
            <Headphones size={18} aria-hidden="true" />
          </span>
          <div>
            <strong>{name}</strong>
            <small>
              {ambient
                ? "Listening with you"
                : music
                  ? "Music player ready"
                  : "Study companion"}
            </small>
            <small>Powered by Gemini AI</small>
          </div>
          <button
            type="button"
            className="icon-btn"
            aria-label="Close chat"
            onClick={() => setOpen(false)}
          >
            <X size={19} />
          </button>
        </header>
        <div
          className="companion-log"
          ref={chatLog}
          role="log"
          aria-label="Conversation"
        >
          <p className="companion-message">
            Ask for a song, artist, or mood, like “acoustic OPM for studying.”
            Say “play music” to hear our built-in focus track.
          </p>
          {messages.map(({ text, from }, index) => (
            <p className="companion-message" key={index} data-from={from}>
              <span className="sr-only">
                {from === "student" ? "You: " : `${name}: `}
              </span>
              {text}
            </p>
          ))}
          {searching && (
            <p className="companion-message">Looking for your song...</p>
          )}
          {replying && <p className="companion-message">{name} is replying…</p>}
        </div>
        <div className="companion-focus-player">
          <strong>Built-in focus music</strong>
          <audio
            ref={player}
            aria-label="Built-in focus music"
            src={`${import.meta.env?.BASE_URL ?? "/"}pip-focus.wav`}
            controls
            loop
            preload="none"
            onPlay={() => {
              setMusic(undefined);
              setAudioError(false);
              setAmbient(true);
            }}
            onPause={() => setAmbient(false)}
            onError={() => {
              setAmbient(false);
              setAudioError(true);
            }}
          />
          {audioError && (
            <small role="status">
              Focus music couldn’t start. Try playing it again.
            </small>
          )}
        </div>
        {music && (
          <div className="companion-player">
            <strong>{music.title}</strong>
            <iframe
              title={music.title}
              src={`https://www.youtube-nocookie.com/embed/${music.id}`}
              allow="encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
            />
            <a
              className="text-link"
              href={`https://www.youtube.com/watch?v=${music.id}`}
              target="_blank"
              rel="noreferrer"
            >
              Watch on YouTube
            </a>
          </div>
        )}
        {query && (tracks.length > 1 || searchUnavailable) && (
          <div className="companion-tracks">
            {tracks
              .filter((track) => track.id !== music?.id)
              .map((track) => (
                <button
                  type="button"
                  className="btn small"
                  key={track.id}
                  onClick={() => openTrack(track)}
                >
                  {track.title}
                </button>
              ))}
            {searchUnavailable && (
              <a
                className="text-link"
                href={`https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`}
                target="_blank"
                rel="noreferrer"
              >
                Find a video link on YouTube
              </a>
            )}
          </div>
        )}
        <div className="companion-quick">
          {online &&
            studyPrompts.map(([label, prompt]) => (
              <button
                key={label}
                type="button"
                className="btn small"
                disabled={searching || replying}
                onClick={() => void sendMessage(prompt)}
              >
                {label}
              </button>
            ))}
          <Link
            className="btn small"
            to="/support?tool=focus"
            onClick={() => setOpen(false)}
          >
            <Timer size={15} /> Focus timer
          </Link>
        </div>
        <form className="companion-composer" onSubmit={talk}>
          <input
            id="companion-message"
            aria-label={`Message ${name}`}
            name="message"
            placeholder={
              searchUnavailable
                ? "Paste a YouTube video link..."
                : `Message ${name}...`
            }
            required
            maxLength={500}
          />
          <button
            className="btn primary"
            disabled={searching || replying}
            aria-label="Send message"
          >
            <Send size={18} />
          </button>
        </form>
        {online && (
          <p className="helper companion-chat-notice">
            Gemini receives your message and up to three recent AI exchanges.
          </p>
        )}
        <details className="companion-options">
          <summary>Companion preferences</summary>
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
        </details>
      </section>
    </aside>
  );
}
