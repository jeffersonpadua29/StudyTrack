import { Send, Timer, X } from "lucide-react";
import { dateKey, displayDate } from "../lib/dates";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useApp } from "../state/AppContext";
import CompanionAvatar from "./CompanionAvatar";
import { useCompanionCare } from "./useCompanionCare";
import { companionDetails, isSpecies, species } from "../lib/petPocket";
import {
  generateLocalCompanionReply,
  usesLocalCompanion,
} from "../services/localCompanion";

import { AccountFunctionError, invokeAccountFunction } from "../services/cloud";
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
  const { data, online, userId } = useApp();
  const { name, character } = data.companion ?? {
    name: "Pip",
    character: "owl",
  };
  const kind = isSpecies(character) ? character : "sprout";
  const { pet, care, reaction } = useCompanionCare(userId, kind, name);
  const localAI = usesLocalCompanion();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<"care" | "ask">("care");
  const [carrying, setCarrying] = useState(false);
  const [tosses, setTosses] = useState(0);
  const companionArea = useRef<HTMLElement>(null);
  const petButton = useRef<HTMLButtonElement>(null);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [roam, setRoam] = useState(true);
  const [messages, setMessages] = useState<Message[]>([]);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [aiSetupRequired, setAiSetupRequired] = useState(false);
  const [music, setMusic] = useState<Track>();
  const [tracks, setTracks] = useState<Track[]>([]);
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [replying, setReplying] = useState(false);
  const [audioError, setAudioError] = useState(false);
  const [searchUnavailable, setSearchUnavailable] = useState(false);
  const chatLog = useRef<HTMLDivElement>(null);
  const composerInput = useRef<HTMLInputElement>(null);
  const chatHistory = useRef<CompanionTurn[]>([]);
  const listening = Boolean(music);
  const conversationStarted = messages.length > 0;
  function setReply(text: string) {
    setMessages((previous) => [...previous.slice(-39), { text, from: "pip" }]);
  }
  useEffect(() => {
    if (open && view === "ask" && chatLog.current)
      chatLog.current.scrollTop = chatLog.current.scrollHeight;
  }, [messages, open, optionsOpen, replying, searching, view]);
  const [ambient, setAmbient] = useState(false);
  const mood = carrying
    ? "carry"
    : pet.nap
      ? "sleep"
      : reaction.mood || (ambient || listening ? "dance" : "idle");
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

  function fitPosition(x: number, y: number) {
    const area = companionArea.current;
    if (!area) return { x, y };
    return {
      x: Math.max(-area.offsetLeft, Math.min(0, x)),
      y: Math.max(-area.offsetTop, Math.min(0, y)),
    };
  }

  useEffect(() => {
    function fitViewport() {
      setPosition(({ x, y }) => fitPosition(x, y));
    }
    window.addEventListener("resize", fitViewport);
    return () => window.removeEventListener("resize", fitViewport);
  }, []);

  function closeControls() {
    setOpen(false);
    petButton.current?.focus();
  }

  function throwBall() {
    if (pet.nap) return;
    const result = care("throw");
    if (result.mood !== "sleep") setTosses((count) => count + 1);
  }

  async function playFocus() {
    if (!player.current) return;
    setOptionsOpen(true);
    try {
      await player.current.play();
      setReply("I put on our focus music.");
    } catch {
      setAudioError(true);
    }
  }
  const drag = useRef({ x: 0, y: 0, left: 0, top: 0, moved: false });

  useEffect(() => {
    if (open || !roam || pet.nap) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const interval = window.setInterval(() => {
      if (!motion.matches)
        setPosition(({ x, y }) => fitPosition(x === 0 ? -58 : 0, y));
    }, 10000);
    return () => window.clearInterval(interval);
  }, [open, pet.nap, roam]);

  function openTrack(track: Track) {
    player.current?.pause();
    setMusic(track);
    setOptionsOpen(true);
    setReply("Press play under Music & preferences to listen here.");
  }

  async function findSong(requested: string) {
    setOptionsOpen(true);
    setMusic(undefined);
    player.current?.pause();
    setTracks([]);
    setQuery(requested);
    setSearchUnavailable(false);
    if (!online) {
      setSearchUnavailable(true);
      setReply(
        "Sign in for in-app song search, or open the search results on YouTube.",
      );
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
          "I couldn’t find an embeddable version. Try another title or open the search results on YouTube.",
        );
      }
    } catch {
      setSearchUnavailable(true);
      setReply(
        "In-app song search is unavailable. You can open the search results on YouTube instead.",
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
    setOptionsOpen(false);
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
      if (music) {
        setOptionsOpen(true);
        setReply("Press play under Music & preferences to listen here.");
      } else if (query) await findSong(query);
      else setReply("Which song should I play? Tell me its title and artist.");
    } else if (
      (localAI || !online) &&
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
    } else if (localAI || online) {
      setReplying(true);
      try {
        const reply = localAI
          ? await generateLocalCompanionReply(
              name,
              species[kind].label,
              message,
              chatHistory.current,
            )
          : await generateCompanionReply(message, chatHistory.current);
        setAiSetupRequired(false);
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
        const setupMissing =
          error instanceof AccountFunctionError &&
          (error.status === 404 ||
            (error.status === 503 &&
              /has not been configured/i.test(error.message)));
        if (setupMissing) setAiSetupRequired(true);
        if (song) {
          setReplying(false);
          await findSong(song.slice(0, 150));
        } else {
          setReply(
            setupMissing
              ? "Gemini study help isn’t set up yet. The StudyTrack administrator needs to add the Gemini API key in Supabase and deploy the study-tutor function."
              : error instanceof Error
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
    <aside
      className="study-companion"
      aria-label="Study companion"
      ref={companionArea}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          event.stopPropagation();
          closeControls();
        }
      }}
    >
      <div
        className={roam ? "companion-stage roaming" : "companion-stage"}
        style={{ translate: `${position.x}px ${position.y}px` }}
      >
        <button
          ref={petButton}
          type="button"
          className="companion-pet"
          aria-expanded={open}
          aria-controls="companion-controls"
          aria-label={`${name} pet controls`}
          aria-describedby="companion-move-help"
          onPointerDown={(event) => {
            if (!event.isPrimary || event.button !== 0) return;
            drag.current = {
              x: event.clientX,
              y: event.clientY,
              left: position.x,
              top: position.y,
              moved: false,
            };
          }}
          onPointerMove={(event) => {
            if (!event.isPrimary || !(event.buttons & 1)) return;
            const start = drag.current;
            const dx = event.clientX - start.x;
            const dy = event.clientY - start.y;
            if (!start.moved && Math.hypot(dx, dy) < 6) return;
            if (!start.moved) {
              event.currentTarget.setPointerCapture(event.pointerId);
              start.moved = true;
              setCarrying(true);
              setRoam(false);
            }
            setPosition(fitPosition(start.left + dx, start.top + dy));
          }}
          onLostPointerCapture={() => setCarrying(false)}
          onClick={(event) => {
            if (event.detail === 0 || !drag.current.moved) setOpen(!open);
          }}
          onKeyDown={(event) => {
            const step = 32;
            const moves: Record<string, [number, number]> = {
              ArrowLeft: [-step, 0],
              ArrowRight: [step, 0],
              ArrowUp: [0, -step],
              ArrowDown: [0, step],
            };
            const move = moves[event.key];
            if (!move) return;
            event.preventDefault();
            setRoam(false);
            setPosition(({ x, y }) => fitPosition(x + move[0], y + move[1]));
          }}
        >
          <CompanionAvatar
            character={character}
            size="var(--companion-size)"
            mood={mood}
          />
        </button>
        <span id="companion-move-help" className="sr-only">
          Drag or use the arrow keys to move.
        </span>
        <button
          type="button"
          className="companion-toy"
          aria-label="Throw ball"
          disabled={Boolean(pet.nap) || pet.energy < 8}
          onClick={throwBall}
        >
          <span key={tosses} data-tossed={tosses > 0} aria-hidden="true" />
        </button>
      </div>
      <div className="sr-only" role="status">
        {reaction.message}
      </div>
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
        id="companion-controls"
        className="companion-chat panel"
        hidden={!open}
        aria-label={`${name} controls`}
      >
        <header className="companion-heading">
          <div>
            <strong>{name}</strong>
            <small>
              {ambient
                ? "Listening with you"
                : music
                  ? "Music player ready"
                  : "Study companion"}
            </small>
            {localAI ? (
              <small>Local Qwen via Ollama</small>
            ) : (
              online && (
                <small>
                  {aiSetupRequired
                    ? "Gemini setup required"
                    : "Powered by Gemini AI"}
                </small>
              )
            )}
          </div>
          <button
            type="button"
            className="icon-btn"
            aria-label="Close pet controls"
            onClick={closeControls}
          >
            <X size={19} />
          </button>
        </header>
        <div className="companion-views" role="group" aria-label="Pet controls">
          <button
            type="button"
            className="btn small"
            aria-pressed={view === "care"}
            onClick={() => setView("care")}
          >
            Care
          </button>
          <button
            type="button"
            className="btn small"
            aria-pressed={view === "ask"}
            onClick={() => setView("ask")}
          >
            Ask {name}
          </button>
        </div>
        <div className="companion-care" hidden={view !== "care"}>
          <div className="companion-care-stats">
            <span>Food {Math.round(pet.food)}%</span>
            <span>Energy {Math.round(pet.energy)}%</span>
            <span>Friendship {Math.round(pet.bond)}%</span>
          </div>
          <p className="helper">{companionDetails(pet).next}</p>
          <div className="companion-care-actions">
            <button
              type="button"
              className="btn small"
              disabled={Boolean(pet.nap)}
              onClick={() => care("feed")}
            >
              Feed
            </button>
            <button
              type="button"
              className="btn small"
              disabled={Boolean(pet.nap)}
              onClick={() => care("pet")}
            >
              Pet
            </button>
            <button
              type="button"
              className="btn small"
              disabled={Boolean(pet.nap) || pet.energy < 8}
              onClick={throwBall}
            >
              Throw ball
            </button>
            <button
              type="button"
              className="btn small"
              onClick={() => care(pet.nap ? "wake" : "sleep")}
            >
              {pet.nap ? "Wake up" : "Nap"}
            </button>
            {pet.egg === "found" && !pet.nap && (
              <>
                <button
                  type="button"
                  className="btn small"
                  onClick={() => care("open")}
                >
                  Open egg
                </button>
                <button
                  type="button"
                  className="btn small"
                  onClick={() => care("wait")}
                >
                  Wait until dawn
                </button>
              </>
            )}
          </div>
          {reaction.message && <p className="helper">{reaction.message}</p>}
          <button
            type="button"
            className="btn small"
            onClick={() => setPosition({ x: 0, y: 0 })}
          >
            Reset pet position
          </button>
        </div>
        <div className="companion-ask" hidden={view !== "ask"}>
          <div
            className="companion-log"
            ref={chatLog}
            role="log"
            aria-label="Conversation"
          >
            {!conversationStarted && (
              <p className="companion-message">
                Ask what’s due, request study help, or say “play music.”
              </p>
            )}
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
            {replying && (
              <p className="companion-message">{name} is replying…</p>
            )}
          </div>
          {!conversationStarted && (localAI || online) && !aiSetupRequired && (
            <div className="companion-quick">
              {studyPrompts.map(([label, prompt]) => (
                <button
                  key={label}
                  type="button"
                  className="btn small"
                  disabled={searching || replying}
                  onClick={() => {
                    composerInput.current?.focus();
                    void sendMessage(prompt);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          <form className="companion-composer" onSubmit={talk}>
            <input
              id="companion-message"
              ref={composerInput}
              aria-label={`Message ${name}`}
              name="message"
              placeholder={`Message ${name}...`}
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
          <details
            className="companion-options"
            open={optionsOpen}
            onToggle={(event) => setOptionsOpen(event.currentTarget.open)}
          >
            <summary>Music &amp; preferences</summary>
            <form
              className="companion-song-search"
              onSubmit={(event) => {
                event.preventDefault();
                const form = event.currentTarget;
                const requested = String(
                  new FormData(form).get("song") ?? "",
                ).trim();
                if (!requested || searching || replying) return;
                void findSong(requested);
              }}
            >
              <label htmlFor="companion-song">Find a song</label>
              <div>
                <input
                  id="companion-song"
                  name="song"
                  type="search"
                  placeholder="Song title or artist"
                  maxLength={150}
                  required
                />
                <button
                  type="submit"
                  className="btn small"
                  disabled={searching || replying}
                >
                  Search
                </button>
              </div>
            </form>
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
                    Open search results on YouTube
                  </a>
                )}
              </div>
            )}
            <Link
              className="btn small"
              to="/support?tool=focus"
              onClick={() => setOpen(false)}
            >
              <Timer size={15} /> Focus timer
            </Link>
            {(localAI || online) && (
              <p className="helper companion-chat-notice">
                {localAI
                  ? "Qwen processes study chat on this computer."
                  : "Gemini receives your message and up to three recent AI exchanges."}
              </p>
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
          </details>
        </div>
      </section>
    </aside>
  );
}
