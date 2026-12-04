import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  BookOpen,
  ClipboardCheck,
  Copy,
  FileText,
  NotebookPen,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useApp } from "../state/AppContext";
import { dateKey } from "../lib/dates";
import { selectNoteHighlights } from "../lib/noteHighlights";
import {
  generateLesson,
  makeRecallQuiz,
  retryMissedQuestions,
  MAX_LESSON_LENGTH,
  readLessonFile,
  type Lesson,
  type LessonMode,
} from "../services/lesson";

const sample = {
  en: {
    answer:
      "Photosynthesis is how plants make sugar for energy. A leaf uses light to combine water from the roots with carbon dioxide from the air. Oxygen is released in the process. Think of a leaf as a solar-powered kitchen.",
    questions: [
      {
        question: "Where does the energy for photosynthesis come from?",
        options: ["Soil", "Light", "Water", "Oxygen"],
        correct: 1,
        explanation: "Plants use energy from light to make sugar.",
      },
      {
        question: "Which gas is released during photosynthesis?",
        options: ["Nitrogen", "Hydrogen", "Carbon dioxide", "Oxygen"],
        correct: 3,
        explanation: "Oxygen is released as a by-product.",
      },
    ],
  },
  fil: {
    answer:
      "Ang potosintesis ay paraan ng halaman para gumawa ng asukal. Ginagamit ng dahon ang liwanag para pagsamahin ang tubig mula sa ugat at carbon dioxide mula sa hangin. Naglalabas din ito ng oxygen. Isipin ang dahon bilang kusinang pinapagana ng araw.",
    questions: [
      {
        question: "Saan nanggagaling ang enerhiya para sa potosintesis?",
        options: ["Lupa", "Liwanag", "Tubig", "Oxygen"],
        correct: 1,
        explanation:
          "Gumagamit ang halaman ng enerhiya mula sa liwanag para gumawa ng asukal.",
      },
      {
        question: "Anong gas ang inilalabas sa potosintesis?",
        options: ["Nitrogen", "Hydrogen", "Carbon dioxide", "Oxygen"],
        correct: 3,
        explanation: "Ang oxygen ay inilalabas bilang produkto ng proseso.",
      },
    ],
  },
};

const tools = [
  { id: "explain", label: "Explain", icon: BookOpen },
  { id: "summary", label: "Summarize", icon: FileText },
  { id: "quiz", label: "Practice quiz", icon: ClipboardCheck },
] as const;

export default function Tutor({ practice = "" }: { practice?: string }) {
  const { data, online, update } = useApp();
  const practiceNote = practice
    ? data.notes.find(
        (note) =>
          note.subject.trim().toLowerCase() === practice.toLowerCase() &&
          note.body.trim(),
      )
    : undefined;
  const practiceText = practiceNote?.body.trim() ?? "";
  const [language, setLanguage] = useState<"en" | "fil">("en");
  const [mode, setMode] = useState<LessonMode>(practice ? "quiz" : "explain");
  const [text, setText] = useState(practiceText.slice(0, MAX_LESSON_LENGTH));
  const [subject, setSubject] = useState(practice.slice(0, 60));
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(
    practiceText.length > MAX_LESSON_LENGTH
      ? "Only the first 30,000 characters were added. You can edit the text below."
      : "",
  );
  const [sourceName, setSourceName] = useState(practiceNote?.title ?? "");
  const [lesson, setLesson] = useState<
    Lesson & {
      subject: string;
      language: "en" | "fil";
      mode: LessonMode;
      origin: "ai" | "highlights" | "example" | "practice";
      title: string;
      material: string;
      highlights?: string[];
      retry?: boolean;
    }
  >();
  const [resultNotice, setResultNotice] = useState("");
  const [savedNote, setSavedNote] = useState(false);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const materialField = useRef<HTMLTextAreaElement>(null);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [score, setScore] = useState<number>();
  const [gradeError, setGradeError] = useState("");
  const notes = data.notes.filter((note) => note.body.trim());
  const activeTool = tools.find((tool) => tool.id === mode)!;
  const modeHelp = {
    explain: "Ask a question or add a lesson for a step-by-step explanation.",
    summary: "Add study material to pull out the main ideas and key points.",
    quiz: "Add study material to get questions you can answer and grade here.",
  }[mode];

  useEffect(() => {
    if (lesson) resultHeading.current?.focus();
  }, [lesson]);

  function showResult(next: NonNullable<typeof lesson>) {
    setLesson(next);
    setScore(undefined);
    setAnswers({});
    setGradeError("");
    setSavedNote(false);
    setResultNotice("");
  }

  function loadText(source: string, name: string) {
    if (!source.trim())
      throw new Error(
        "No selectable text was found. For scanned PDFs, paste the text or upload a text file.",
      );
    setText(source.trim().slice(0, MAX_LESSON_LENGTH));
    setSourceName(name);
    setNotice(
      source.trim().length > MAX_LESSON_LENGTH
        ? "Only the first 30,000 characters were added. You can edit the text below."
        : "The file text is now in Study material. Review or edit it before sending.",
    );
  }

  function removeSource() {
    const importedTopic = sourceName
      .replace(/\.(pdf|txt|md)$/i, "")
      .slice(0, 60);
    if (subject === importedTopic) setSubject("");
    setSourceName("");
    setText("");
    setError("");
    setNotice("Study material removed.");
    materialField.current?.focus();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!text.trim() || (mode === "quiz" && !subject.trim())) {
      setError(
        "Enter a question or add study material. For quizzes, add a topic too.",
      );
      return;
    }
    const context = {
      subject: subject.trim(),
      language,
      mode,
      material: text,
      title: sourceName.replace(/\.(pdf|md|txt)$/i, "").trim(),
    };
    setNotice("");
    setLesson(undefined);
    setResultNotice("");
    setBusy(online ? "Generating study help…" : "Selecting key excerpts…");
    function localStudyHelp() {
      const highlights = selectNoteHighlights(text);
      if (mode === "summary" && highlights.length) {
        showResult({
          ...context,
          origin: "highlights",
          highlights,
          answer: highlights.join("\n\n"),
          questions: [],
        });
        setResultNotice("These key excerpts were selected on your device.");
        return true;
      }
      if (mode === "quiz") {
        const questions = makeRecallQuiz(highlights);
        if (questions.length) {
          showResult({ ...context, origin: "practice", answer: "", questions });
          setResultNotice(
            "This fill-in-the-blank quiz was made on your device from your study material.",
          );
          return true;
        }
      }
      return false;
    }
    try {
      if (online) {
        const next = await generateLesson(mode, language, text);
        showResult({ ...next, ...context, origin: "ai" });
      } else if (!localStudyHelp()) {
        setError(
          mode === "explain"
            ? "Sign in to use Gemini explanations."
            : "Add several sentences of study material to continue.",
        );
      }
    } catch (failure) {
      if (!localStudyHelp())
        setError(
          failure instanceof Error
            ? failure.message
            : "The tutor could not respond.",
        );
    } finally {
      setBusy("");
    }
  }

  function saveNote() {
    if (!lesson?.answer || savedNote) return;
    const label =
      lesson.mode === "summary" ? "Study summary" : "Lesson explanation";
    const note = {
      id: crypto.randomUUID(),
      title: (lesson.title ? `${label} · ${lesson.title}` : label).slice(
        0,
        120,
      ),
      body: lesson.answer,
      subject: lesson.subject || "Study help",
      tags: lesson.origin === "highlights" ? "highlights" : "tutor",
      link: "",
      author: data.profile.name,
      date: dateKey(),
    };
    update((prev) => ({ ...prev, notes: [note, ...prev.notes] }));
    setSavedNote(true);
    setResultNotice("");
  }

  function grade(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!lesson || score !== undefined) return;
    if (Object.keys(answers).length !== lesson.questions.length) {
      setGradeError(
        lesson.language === "fil"
          ? "Sagutin ang lahat ng tanong."
          : "Answer every question before checking your score.",
      );
      return;
    }
    const correct = lesson.questions.filter(
      (question, index) => answers[index] === question.correct,
    ).length;
    setScore(correct);
    setGradeError("");
    if (!lesson.retry && (lesson.origin !== "example" || !online)) {
      const result = {
        id: crypto.randomUUID(),
        subject: lesson.subject,
        correct,
        total: lesson.questions.length,
        date: dateKey(),
      };
      update((prev) => ({
        ...prev,
        quizResults: [...(prev.quizResults ?? []), result],
      }));
    }
  }

  function retryQuiz() {
    if (!lesson || score === undefined) return;
    const questions = retryMissedQuestions(lesson.questions, answers);
    if (questions.length) showResult({ ...lesson, questions, retry: true });
  }

  const filipino = lesson?.language === "fil";
  return (
    <div className="tutor-workspace">
      <section className="panel student-tool form tutor-editor">
        <header className="tutor-panel-heading">
          <span className="tutor-symbol">
            <Sparkles size={22} aria-hidden="true" />
          </span>
          <div>
            <h2>Gemini tutor</h2>
            <p className="helper">Powered by Gemini AI</p>
            <p className="helper">
              Ask a question or start with your own notes.
            </p>
          </div>
        </header>
        {!online && (
          <p className="helper">
            Try the example, extract key points, or make a practice quiz on this
            device. Sign in for Gemini explanations.
          </p>
        )}
        <form className="form" onSubmit={submit}>
          <fieldset disabled={Boolean(busy)} className="form">
            <fieldset className="tutor-modes">
              <legend>What would you like to do?</legend>
              <div>
                {tools.map(({ id, label, icon: ModeIcon }) => (
                  <label className="tutor-mode" key={id}>
                    <input
                      type="radio"
                      name="tutor-mode"
                      checked={id === mode}
                      onChange={() => {
                        setMode(id);
                        setError("");
                      }}
                    />
                    <ModeIcon size={16} aria-hidden="true" /> {label}
                  </label>
                ))}
              </div>
            </fieldset>
            <p className="helper">{modeHelp}</p>
            <label>
              Response language
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as typeof language)}
              >
                <option value="en">English</option>
                <option value="fil">Filipino</option>
              </select>
            </label>
            <details className="tutor-attachment">
              <summary>
                <Upload size={17} aria-hidden="true" /> Import notes or a file
              </summary>
              <div className="form">
                <label>
                  PDF, TXT, or Markdown (up to 10 MB)
                  <input
                    type="file"
                    accept=".pdf,.txt,.md"
                    onChange={async (e) => {
                      const file = e.currentTarget.files?.[0];
                      e.currentTarget.value = "";
                      if (!file) return;
                      setBusy("Reading your file…");
                      setError("");
                      setNotice("");
                      try {
                        loadText(await readLessonFile(file), file.name);
                        setSubject(
                          file.name
                            .replace(/\.(pdf|txt|md)$/i, "")
                            .slice(0, 60),
                        );
                      } catch (failure) {
                        setError(
                          failure instanceof Error
                            ? failure.message
                            : "The file could not be read.",
                        );
                      } finally {
                        setBusy("");
                      }
                    }}
                  />
                </label>
                {notes.length > 0 && (
                  <label>
                    Use a saved note
                    <select
                      value=""
                      onChange={(e) => {
                        const note = notes.find(
                          (item) => item.id === e.target.value,
                        );
                        if (note) {
                          setError("");
                          loadText(note.body, note.title);
                          setSubject(note.subject.slice(0, 60));
                        }
                      }}
                    >
                      <option value="">Choose a note</option>
                      {notes.map((note) => (
                        <option key={note.id} value={note.id}>
                          {note.title}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            </details>
            {sourceName && (
              <div className="tutor-source">
                <FileText size={15} aria-hidden="true" />
                <span>{sourceName}</span>
                <button
                  type="button"
                  className="btn small"
                  aria-label={`Remove ${sourceName}`}
                  onClick={removeSource}
                >
                  <X size={15} aria-hidden="true" />
                  Remove
                </button>
              </div>
            )}
            <label>
              {mode === "explain" && !sourceName
                ? "Question or lesson"
                : "Study material"}
              <textarea
                required
                ref={materialField}
                rows={8}
                maxLength={MAX_LESSON_LENGTH}
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  setNotice("");
                  setError("");
                  if (!e.target.value) setSourceName("");
                }}
                placeholder={
                  mode === "explain"
                    ? "What would you like explained?"
                    : "Paste your notes, or add a file above."
                }
              />
            </label>
            <p className="tutor-count">
              {text.length.toLocaleString()} /{" "}
              {MAX_LESSON_LENGTH.toLocaleString()} characters
            </p>
            {mode === "quiz" && (
              <label>
                Topic to track
                <input
                  required
                  maxLength={60}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                />
              </label>
            )}
            {online && (
              <p className="helper">
                Gemini requests send your text to Google. Remove personal
                details before submitting.
              </p>
            )}
            {(online || mode !== "explain") && (
              <button className="btn primary w-fit" type="submit">
                {mode === "explain"
                  ? "Ask Gemini"
                  : online || mode === "quiz"
                    ? activeTool.label
                    : "Find key excerpts"}
              </button>
            )}
            {!online && (
              <button
                className="btn primary w-fit"
                type="button"
                onClick={() => {
                  showResult({
                    answer: mode === "quiz" ? "" : sample[language].answer,
                    questions:
                      mode === "quiz" ? sample[language].questions : [],
                    language,
                    subject: "Photosynthesis (example)",
                    title: "Photosynthesis",
                    mode,
                    material: "",
                    origin: "example",
                  });
                }}
              >
                Try a photosynthesis example
              </button>
            )}
          </fieldset>
        </form>
        {busy && <p role="status">{busy}</p>}
        {notice && <p role="status">{notice}</p>}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </section>
      <section
        className="panel student-tool form tutor-results"
        lang={filipino ? "fil" : "en"}
      >
        <header className="tutor-panel-heading">
          <span className="tutor-symbol mint">
            <NotebookPen size={22} aria-hidden="true" />
          </span>
          <div>
            <h2 ref={resultHeading} tabIndex={-1}>
              {lesson?.origin === "highlights"
                ? "Key excerpts"
                : lesson?.questions.length
                  ? lesson.retry
                    ? filipino
                      ? "Balikan ang mga tanong na namali"
                      : "Retry missed questions"
                    : filipino
                      ? "Pagsasanay"
                      : "Practice quiz"
                  : filipino
                    ? "Gabay sa pag-aaral"
                    : "Study help"}
            </h2>
            {lesson?.title && <p className="helper">{lesson.title}</p>}
          </div>
        </header>
        {resultNotice && (
          <p className="tutor-result-notice" role="status">
            {resultNotice}
          </p>
        )}
        {!lesson && (
          <div className="tutor-empty">
            <BookOpen size={30} aria-hidden="true" />
            <p>
              {busy
                ? busy
                : "Your explanation, summary, or quiz will appear here."}
            </p>
          </div>
        )}
        {lesson && (
          <div className="tutor-result-body">
            {lesson.origin === "example" && (
              <p className="helper">
                {filipino
                  ? "Halimbawa tungkol sa potosintesis"
                  : "Photosynthesis example"}
              </p>
            )}
            {lesson.highlights ? (
              <ul className="tutor-highlights">
                {lesson.highlights.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            ) : (
              lesson.answer && <p className="student-output">{lesson.answer}</p>
            )}
            {lesson.answer && lesson.origin !== "example" && (
              <div className="tutor-result-actions">
                <button
                  type="button"
                  className="btn"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(lesson.answer);
                      setResultNotice("Copied to your clipboard.");
                    } catch {
                      setResultNotice(
                        "Copy is unavailable. Select the result text to copy it.",
                      );
                    }
                  }}
                >
                  <Copy size={16} aria-hidden="true" /> Copy
                </button>
                {savedNote ? (
                  <Link className="btn" to="/notes">
                    Open saved note
                  </Link>
                ) : (
                  <button type="button" className="btn" onClick={saveNote}>
                    <NotebookPen size={16} aria-hidden="true" /> Save to notes
                  </button>
                )}
                {online && lesson.mode === "summary" && (
                  <button
                    type="button"
                    className="btn"
                    disabled={Boolean(busy)}
                    onClick={() => {
                      setMode("quiz");
                      setText(lesson.material);
                      setSourceName(lesson.title);
                      setSubject((lesson.subject || lesson.title).slice(0, 60));
                      setError("");
                      materialField.current?.focus();
                    }}
                  >
                    Make a quiz from this material
                  </button>
                )}
              </div>
            )}
            {lesson && lesson.questions.length > 0 && (
              <form className="form" onSubmit={grade}>
                {lesson.questions.map((question, index) => (
                  <fieldset
                    key={index}
                    className="form tutor-question"
                    disabled={score !== undefined}
                  >
                    <legend className="font-semibold">
                      {index + 1}. {question.question}
                    </legend>
                    {question.options.map((option, optionIndex) => (
                      <label
                        key={optionIndex}
                        className="flex min-h-11 items-center gap-2"
                      >
                        <input
                          type="radio"
                          name={`question-${index}`}
                          checked={answers[index] === optionIndex}
                          onChange={() =>
                            setAnswers((prev) => ({
                              ...prev,
                              [index]: optionIndex,
                            }))
                          }
                        />
                        {option}
                      </label>
                    ))}
                    {score !== undefined && (
                      <p className="helper">
                        {filipino ? "Tamang sagot" : "Correct answer"} ·{" "}
                        {question.options[question.correct]}.{" "}
                        {question.explanation}
                      </p>
                    )}
                  </fieldset>
                ))}
                {gradeError && (
                  <p className="error" role="alert">
                    {gradeError}
                  </p>
                )}
                {score === undefined ? (
                  <button className="btn primary w-fit">
                    {filipino ? "Suriin ang mga sagot" : "Check answers"}
                  </button>
                ) : (
                  <>
                    <strong className="tutor-result-notice" role="status">
                      {filipino ? "Iskor" : "Score"} · {score}/
                      {lesson.questions.length}
                    </strong>
                    {score < lesson.questions.length && (
                      <button
                        className="btn primary w-fit"
                        type="button"
                        onClick={retryQuiz}
                      >
                        {filipino
                          ? "Ulitin ang mga tanong na namali"
                          : "Retry missed questions"}
                      </button>
                    )}
                  </>
                )}
              </form>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
