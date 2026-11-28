import { useState, type FormEvent } from "react";
import { useApp } from "../state/AppContext";
import { dateKey } from "../lib/dates";
import {
  generateLesson,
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

export default function Tutor() {
  const { data, online, update } = useApp();
  const [language, setLanguage] = useState<"en" | "fil">("en");
  const [mode, setMode] = useState<LessonMode>("explain");
  const [text, setText] = useState("");
  const [subject, setSubject] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [lesson, setLesson] = useState<
    Lesson & { subject: string; language: "en" | "fil"; example: boolean }
  >();
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [score, setScore] = useState<number>();
  const [gradeError, setGradeError] = useState("");
  const notes = data.notes.filter((note) => note.body.trim());

  function loadText(source: string) {
    if (!source.trim())
      throw new Error(
        "No selectable text was found. For scanned PDFs, paste the text or upload a text file.",
      );
    setText(source.trim().slice(0, MAX_LESSON_LENGTH));
    setNotice(
      source.trim().length > MAX_LESSON_LENGTH
        ? "Only the first 30,000 characters were added. You can edit the text below."
        : "Text added. Review it before sending.",
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!text.trim() || (mode === "quiz" && !subject.trim())) {
      setError("Enter your question or notes and add a topic for quizzes.");
      return;
    }
    setBusy("Generating study help…");
    try {
      const next = await generateLesson(mode, language, text);
      setLesson({ ...next, subject: subject.trim(), language, example: false });
      setScore(undefined);
      setAnswers({});
      setGradeError("");
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "The tutor could not respond.",
      );
    } finally {
      setBusy("");
    }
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
    if (!lesson.example || !online) {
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

  const filipino = lesson?.language === "fil";
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <section className="panel student-tool form">
        <h2>AI tutor</h2>
        {!online && (
          <p className="helper">
            Try the example below. An online account is required to generate
            answers from your own material.
          </p>
        )}
        <form className="form" onSubmit={submit}>
          <fieldset disabled={Boolean(busy)} className="form">
            <div className="grid gap-3 sm:grid-cols-2">
              <label>
                What do you need?
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value as LessonMode)}
                >
                  <option value="explain">Explain a lesson</option>
                  <option value="summary">Summarize notes</option>
                  <option value="quiz">Make a practice quiz</option>
                </select>
              </label>
              <label>
                Response language
                <select
                  value={language}
                  onChange={(e) =>
                    setLanguage(e.target.value as typeof language)
                  }
                >
                  <option value="en">English</option>
                  <option value="fil">Filipino</option>
                </select>
              </label>
            </div>
            <details>
              <summary>Add notes or a PDF</summary>
              <div className="form">
                <label>
                  Upload PDF, TXT, or Markdown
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
                        loadText(await readLessonFile(file));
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
                          loadText(note.body);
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
            <label>
              {mode === "explain" ? "Question or lesson" : "Study material"}
              <textarea
                required
                rows={7}
                maxLength={MAX_LESSON_LENGTH}
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  setNotice("");
                }}
              />
            </label>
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
                The text above is sent to the AI provider. Remove personal or
                sensitive details first.
              </p>
            )}
            {online && (
              <button className="btn primary w-fit">
                {mode === "quiz"
                  ? "Create quiz"
                  : mode === "summary"
                    ? "Summarize"
                    : "Ask tutor"}
              </button>
            )}
            {!online && (
              <button
                className="btn primary w-fit"
                type="button"
                onClick={() => {
                  setLesson({
                    answer: mode === "quiz" ? "" : sample[language].answer,
                    questions:
                      mode === "quiz" ? sample[language].questions : [],
                    language,
                    subject: "Photosynthesis (example)",
                    example: true,
                  });
                  setScore(undefined);
                  setAnswers({});
                  setGradeError("");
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
        className="panel student-tool form self-start"
        lang={filipino ? "fil" : "en"}
      >
        <h2>{filipino ? "Gabay sa pag-aaral" : "Study help"}</h2>
        {!lesson && (
          <p className="helper">
            Your explanation, summary, or quiz will appear here.
          </p>
        )}
        <div aria-live="polite">
          {lesson?.example && (
            <p className="helper">
              {filipino
                ? "Halimbawa tungkol sa potosintesis"
                : "Photosynthesis example"}
            </p>
          )}
          {lesson?.answer && <p className="student-output">{lesson.answer}</p>}
          {lesson && lesson.questions.length > 0 && (
            <form className="form" onSubmit={grade}>
              {lesson.questions.map((question, index) => (
                <fieldset
                  key={index}
                  className="form"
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
                <strong role="status">
                  {filipino ? "Iskor" : "Score"} · {score}/
                  {lesson.questions.length}
                </strong>
              )}
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
