import { Cat, Dog } from "lucide-react";
import type { AppData } from "../types";

export default function CompanionAvatar({
  character = "owl",
  size = 39,
}: {
  character?: NonNullable<AppData["companion"]>["character"];
  size?: number;
}) {
  if (character === "cat") return <Cat aria-hidden="true" size={size} />;
  if (character === "dog") return <Dog aria-hidden="true" size={size} />;

  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">
      <path
        d="M18 40v4m12-4v4"
        stroke="#151617"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M8 18 9 6l11 5h8l11-5 1 12v10a16 16 0 0 1-32 0Z"
        fill="#B09CFB"
        stroke="#151617"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M9 28c-5 1-5 8 0 9m30-9c5 1 5 8 0 9"
        stroke="#151617"
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
      />
      <circle
        cx="17"
        cy="22"
        r="7"
        fill="#FAFAF9"
        stroke="#151617"
        strokeWidth="1.4"
      />
      <circle
        cx="31"
        cy="22"
        r="7"
        fill="#FAFAF9"
        stroke="#151617"
        strokeWidth="1.4"
      />
      <circle cx="18" cy="22" r="2.5" fill="#151617" />
      <circle cx="30" cy="22" r="2.5" fill="#151617" />
      <path
        d="M20 28h8l-4 5Z"
        fill="#FFBE98"
        stroke="#151617"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}
