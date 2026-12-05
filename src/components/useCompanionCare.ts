import { useEffect, useState } from "react";
import { act, advance, fresh, type Pet, type Species } from "../lib/petPocket";

function readPet(key: string, kind: Species, name: string) {
  const initial = fresh(Date.now(), kind, name);
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "null") as Pet | null;
    if (!saved || !Array.isArray(saved.items) || !Array.isArray(saved.journal))
      return initial;
    const pet = { ...initial, ...saved, kind, name };
    advance(pet, Date.now());
    return pet;
  } catch {
    return initial;
  }
}

export function useCompanionCare(
  userId: string | undefined,
  kind: Species,
  name: string,
) {
  const key = `studytrack:pet-pocket:${userId ?? "demo"}`;
  const [pet, setPet] = useState(() => readPet(key, kind, name));
  const [reaction, setReaction] = useState({ mood: "", message: "" });

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(pet));
    } catch {
      // Keep care usable when browser storage is unavailable.
    }
  }, [key, pet]);

  const nextUpdate = pet.nap || (pet.egg === "waiting" ? pet.dawn : 0);
  useEffect(() => {
    const timer = window.setTimeout(
      () => {
        const updated = structuredClone(pet);
        advance(updated, Date.now());
        setPet(updated);
      },
      nextUpdate
        ? Math.min(60_000, Math.max(0, nextUpdate - Date.now()))
        : 60_000,
    );
    return () => window.clearTimeout(timer);
  }, [nextUpdate, pet]);

  useEffect(() => {
    if (!reaction.mood) return;
    const timer = window.setTimeout(() => {
      setReaction((current) => ({ ...current, mood: "" }));
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [reaction]);

  function care(action: string) {
    const updated = { ...structuredClone(pet), kind, name };
    const nextReaction = act(updated, action, Date.now());
    updated.journal = updated.journal.slice(-100);
    setPet(updated);
    if (action === "throw" && nextReaction.mood === "happy") {
      nextReaction.mood = "pounce";
    }
    setReaction(nextReaction);
    return nextReaction;
  }

  return { pet, care, reaction };
}
