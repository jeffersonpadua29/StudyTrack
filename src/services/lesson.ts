import { AccountFunctionError, invokeAccountFunction } from "./cloud";

export const MAX_LESSON_LENGTH = 30_000;
export type QuizQuestion = {
  question: string;
  options: string[];
  correct: number;
  explanation: string;
};
export type Lesson = { answer: string; questions: QuizQuestion[] };
export type LessonMode = "explain" | "summary" | "quiz";

export async function generateLesson(
  mode: LessonMode,
  language: "en" | "fil",
  text: string,
): Promise<Lesson> {
  let data: Lesson;
  try {
    data = await invokeAccountFunction<Lesson>("study-tutor", {
      mode,
      language,
      text,
    });
  } catch (error) {
    if (error instanceof AccountFunctionError && error.status === 404) {
      throw new Error("The Gemini tutor has not been deployed yet.");
    }
    throw error;
  }
  if (!data?.answer && !data?.questions?.length)
    throw new Error("The tutor returned an empty response.");
  return data;
}

export type CompanionTurn = { message: string; answer: string };

export function generateCompanionReply(text: string, history: CompanionTurn[]) {
  return invokeAccountFunction<{ answer: string; songQuery: string }>(
    "study-tutor",
    { mode: "companion", language: "en", text, history },
  );
}

export async function readLessonFile(file: File) {
  if (file.size > 10 * 1024 * 1024)
    throw new Error("Choose a file smaller than 10 MB.");
  if (/\.txt$|\.md$/i.test(file.name)) return file.text();
  if (!/\.pdf$/i.test(file.name))
    throw new Error("Choose a PDF, TXT, or Markdown file.");
  const pdfjs = await import("pdfjs-dist");
  const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const loading = pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
  });
  try {
    const pdf = await loading.promise;
    if (pdf.numPages > 60)
      throw new Error("Choose a PDF with 60 pages or fewer.");
    const pages: string[] = [];
    let length = 0;
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const { items } = await page.getTextContent();
      const text = items
        .map((item) =>
          "str" in item ? item.str + (item.hasEOL ? "\n" : " ") : "",
        )
        .join("");
      pages.push(text);
      length += text.length;
      if (length > MAX_LESSON_LENGTH) break;
    }
    return pages.join("\n\n");
  } finally {
    await loading.destroy();
  }
}

export function retryMissedQuestions(
  questions: QuizQuestion[],
  answers: Record<number, number>,
): QuizQuestion[] {
  return questions
    .filter((question, index) => answers[index] !== question.correct)
    .map((question) => {
      const order = question.options.map((_, index) => index);
      for (let index = order.length - 1; index > 0; index--) {
        const swap = Math.floor(Math.random() * (index + 1));
        [order[index], order[swap]] = [order[swap], order[index]];
      }
      const original = question.correct;
      if (order.length > 1 && order[original] === original) {
        const next = (original + 1) % order.length;
        [order[original], order[next]] = [order[next], order[original]];
      }
      return {
        ...question,
        options: order.map((index) => question.options[index]),
        correct: order.indexOf(original),
      };
    });
}

export function makeRecallQuiz(lines: string[]): QuizQuestion[] {
  const entries = lines.flatMap((line) => {
    const word = line.match(/\p{L}{6,}/u)?.[0];
    return word ? [{ line, word }] : [];
  });
  const words = [...new Set(entries.map(({ word }) => word.toLowerCase()))];
  if (words.length < 3) return [];
  return entries.slice(0, 5).map(({ line, word }, index) => {
    const distractors = words
      .filter((value) => value !== word.toLowerCase())
      .slice(0, 3);
    const correct = index % (distractors.length + 1);
    const options = [...distractors];
    options.splice(correct, 0, word.toLowerCase());
    return {
      question: line.replace(word, "_____"),
      options,
      correct,
      explanation: line,
    };
  });
}
