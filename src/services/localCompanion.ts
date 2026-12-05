import type { CompanionTurn } from "./lesson";

export function usesLocalCompanion() {
  return (
    typeof window !== "undefined" &&
    window.location.protocol === "http:" &&
    ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname)
  );
}

export async function generateLocalCompanionReply(
  name: string,
  character: string,
  text: string,
  history: CompanionTurn[],
) {
  try {
    const response = await fetch("/api/local-companion", {
      method: "POST",
      credentials: "omit",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(90_000),
      body: JSON.stringify({
        model: "qwen3:4b-instruct",
        stream: false,
        think: false,
        options: { num_ctx: 8192, num_predict: 600, temperature: 0.25 },
        messages: [
          {
            role: "system",
            content: `You are ${JSON.stringify(name)}, a ${character} and friendly study companion in StudyTrack. Give concise, practical study help. When quizzing, ask one question at a time and wait for the student's answer. Reply in the student's language where possible. Return plain text. You cannot take actions or access the student's files.`,
          },
          ...history.slice(-3).flatMap(({ message, answer }) => [
            { role: "user", content: message },
            { role: "assistant", content: answer },
          ]),
          { role: "user", content: text },
        ],
      }),
    });
    if (!response.ok) throw new Error("Ollama request failed.");
    const data = await response.json();
    const answer =
      typeof data?.message?.content === "string"
        ? data.message.content.trim()
        : "";
    if (!answer) throw new Error("Ollama returned an empty reply.");
    return { answer, songQuery: "" };
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError")
      throw new Error("Qwen took too long to reply. Try a shorter message.");
    throw new Error(
      "Qwen couldn't reply. Check that Ollama is running and qwen3:4b-instruct is installed.",
    );
  }
}
