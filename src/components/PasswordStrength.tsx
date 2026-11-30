import { Check, Circle } from "lucide-react";
import { passwordRules } from "../lib/password";

export default function PasswordStrength({
  value,
  id,
}: {
  value: string;
  id: string;
}) {
  const checks = passwordRules.map(({ matches }) => matches(value));
  const score = checks.filter(Boolean).length;
  const label = !value
    ? "Not entered"
    : score === checks.length
      ? "Strong"
      : score >= 3
        ? "Fair"
        : "Weak";
  return (
    <div className="password-strength" id={id} data-score={score}>
      <strong>
        Password strength <span aria-live="polite">{label}</span>
      </strong>
      <meter
        min={0}
        max={checks.length}
        value={score}
        aria-label="Password requirements met"
      />
      <ul>
        {passwordRules.map(({ label: rule }, index) => {
          const Marker = checks[index] ? Check : Circle;
          return (
            <li key={rule} data-met={checks[index]}>
              <Marker size={14} aria-hidden="true" />
              {rule}
              <span className="sr-only">
                {checks[index] ? " met" : " required"}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
