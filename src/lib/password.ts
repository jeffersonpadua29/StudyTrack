export const passwordRules = [
  {
    label: "At least 12 characters",
    matches: (value: string) => [...value].length >= 12,
  },
  {
    label: "An uppercase letter",
    matches: (value: string) => /[A-Z]/.test(value),
  },
  {
    label: "A lowercase letter",
    matches: (value: string) => /[a-z]/.test(value),
  },
  { label: "A number", matches: (value: string) => /[0-9]/.test(value) },
  {
    label: "A symbol (for example !, @, or #)",
    matches: (value: string) =>
      /[!@#$%^&*()_+\-=\[\]{};:'",.<>/?~`|\\]/.test(value),
  },
];

export function acceptsPassword(value: string) {
  return passwordRules.every(({ matches }) => matches(value));
}
