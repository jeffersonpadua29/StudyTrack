const common = new Set(
  "about after also and are because been before can could does from have into its like more most other over some than that the their them then there these they this those through was were what when where which while will with would you your ang mga bilang isang kaya mula naman para upang".split(
    " ",
  ),
);

/** Select verbatim excerpts from the notes and keep them in reading order. */
export function selectNoteHighlights(text: string): string[] {
  const seen = new Set<string>();
  const candidates = text
    .split(/\n+|(?<=[.!?])\s+(?=\p{Lu})/u)
    .flatMap((line) => {
      const excerpt = line
        .replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "")
        .replace(/\s+/g, " ")
        .trim();
      const key = excerpt.toLocaleLowerCase();
      if (excerpt.length < 12 || seen.has(key)) return [];
      seen.add(key);
      const words =
        key.match(/\p{L}{3,}/gu)?.filter((word) => !common.has(word)) ?? [];
      return [{ excerpt, words, index: seen.size }];
    });
  if (!candidates.length) {
    const cleaned = text.trim();
    return cleaned ? [cleaned] : [];
  }

  const frequency = new Map<string, number>();
  for (const { words } of candidates) {
    for (const word of new Set(words))
      frequency.set(word, (frequency.get(word) ?? 0) + 1);
  }
  return candidates
    .map((candidate) => ({
      ...candidate,
      weight:
        [...new Set(candidate.words)].reduce(
          (score, word) => score + Math.min(4, frequency.get(word) ?? 0),
          0,
        ) / Math.sqrt(Math.max(1, candidate.words.length)),
    }))
    .sort((a, b) => b.weight - a.weight || a.index - b.index)
    .slice(0, 5)
    .sort((a, b) => a.index - b.index)
    .map(({ excerpt }) =>
      excerpt.length <= 360
        ? excerpt
        : excerpt.slice(0, 360).replace(/\s+\S*$/, "") + "…",
    );
}
