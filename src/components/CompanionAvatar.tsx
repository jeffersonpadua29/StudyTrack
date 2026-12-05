import type { CSSProperties } from "react";
import { isSpecies } from "../lib/petPocket";
import type { AppData } from "../types";

const animations: Record<string, [row: number, seconds: number]> = {
  idle: [0, 3.1],
  eat: [1, 0.65],
  happy: [2, 0.7],
  sleep: [3, 1.8],
  surprised: [4, 0.65],
  smoke: [4, 0.65],
  dance: [5, 0.85],
  stretch: [6, 1.2],
  carry: [9, 0.42],
  pounce: [12, 0.8],
};

export default function CompanionAvatar({
  character = "owl",
  size = 39,
  mood = "idle",
}: {
  character?: NonNullable<AppData["companion"]>["character"];
  size?: number | string;
  mood?: string;
}) {
  const species = isSpecies(character) ? character : "sprout";
  const [row, seconds] = animations[mood] ?? animations.idle;
  return (
    <span
      aria-hidden="true"
      className="companion-sprite"
      style={
        {
          backgroundImage: `url(${import.meta.env?.BASE_URL ?? "/"}pet-pocket/${species}.png)`,
          "--sprite-size": typeof size === "number" ? `${size}px` : size,
          "--sprite-row": row,
          "--sprite-speed": `${seconds}s`,
        } as CSSProperties
      }
    />
  );
}
