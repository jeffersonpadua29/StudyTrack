import { useEffect, useId, useState } from "react";
import { Field } from "./ui";
import { invokeAccountFunction } from "../services/cloud";

export default function ProfileSuggestion({
  name,
  label,
  initial,
  online,
}: {
  name: "university" | "course";
  label: string;
  initial: string;
  online: boolean;
}) {
  const id = useId();
  const [value, setValue] = useState(initial);
  const [matches, setMatches] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const expanded = open && matches.length > 0;
  useEffect(() => {
    if (!online || !open || value.trim().length < 2) return;
    let current = true;
    const timer = window.setTimeout(async () => {
      try {
        const result = await invokeAccountFunction<{ matches: string[] }>(
          "study-profile",
          { action: "suggest", kind: name, query: value },
        );
        if (current) setMatches(result.matches);
      } catch {
        /* Students can still keep their own spelling. */
      }
    }, 250);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [name, online, open, value]);

  function pick(next: string) {
    setValue(next);
    setOpen(false);
    setMatches([]);
    setActive(-1);
  }

  return (
    <Field label={label} hint="Choose a suggestion or save what you type.">
      <div className="profile-suggest">
        <input
          name={name}
          maxLength={160}
          value={value}
          autoComplete="off"
          aria-label={label}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={expanded}
          aria-controls={expanded ? id : undefined}
          aria-activedescendant={
            expanded && active >= 0 ? `${id}-${active}` : undefined
          }
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onChange={(event) => {
            setValue(event.target.value);
            setOpen(true);
            setActive(-1);
            setMatches([]);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              setOpen(false);
              return;
            }
            if (!expanded) return;
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              setActive((index) =>
                event.key === "ArrowDown"
                  ? (index + 1) % matches.length
                  : index <= 0
                    ? matches.length - 1
                    : index - 1,
              );
            } else if (event.key === "Enter" && active >= 0) {
              event.preventDefault();
              pick(matches[active]);
            }
          }}
        />
        {expanded && (
          <ul
            className="profile-options"
            id={id}
            role="listbox"
            aria-label={`${label} suggestions`}
          >
            {matches.map((match, index) => (
              <li
                id={`${id}-${index}`}
                role="option"
                key={match}
                aria-selected={index === active}
                onPointerDown={(event) => event.preventDefault()}
                onClick={() => pick(match)}
              >
                {match}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Field>
  );
}
