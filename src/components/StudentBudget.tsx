import { useEffect, useRef, useState, type FormEvent } from "react";
import { Wallet } from "lucide-react";
import { dateKey, displayDate } from "../lib/dates";
import { useApp } from "../state/AppContext";
import type { BudgetEntry } from "../types";
import { Field } from "./ui";

const pesos = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
});

export default function StudentBudget() {
  const { data, update } = useApp();
  const [month, setMonth] = useState(() => dateKey().slice(0, 7));
  const [editor, setEditor] = useState<BudgetEntry | "new">();
  const [confirmDelete, setConfirmDelete] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const addButton = useRef<HTMLButtonElement>(null);
  const typeInput = useRef<HTMLSelectElement>(null);
  useEffect(() => {
    if (editor) typeInput.current?.focus();
  }, [editor]);
  const entries = (data.budgetEntries ?? [])
    .filter((entry) => entry.date.slice(0, 7) === month)
    .sort((first, second) => second.date.localeCompare(first.date));
  const income = entries.reduce(
    (total, entry) =>
      total + (entry.kind === "income" ? entry.amountInCentavos : 0),
    0,
  );
  const expenses = entries.reduce(
    (total, entry) =>
      total + (entry.kind === "expense" ? entry.amountInCentavos : 0),
    0,
  );
  const editing = editor === "new" ? undefined : editor;

  function closeEditor() {
    setEditor(undefined);
    setError("");
    addButton.current?.focus();
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const kind = values.get("kind");
    const label = String(values.get("label") ?? "").trim();
    const amount = String(values.get("amount") ?? "").trim();
    const date = String(values.get("date") ?? "");
    const [whole, fraction = ""] = amount.split(".");
    const amountInCentavos =
      Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
    if (
      (kind !== "income" && kind !== "expense") ||
      !label ||
      label.length > 80 ||
      !/^\d{1,6}(?:\.\d{1,2})?$/.test(amount) ||
      amountInCentavos <= 0 ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date)
    ) {
      setError(
        "Enter a description, a valid date, and a positive amount in pesos with up to two decimal places.",
      );
      return;
    }

    const entry = {
      id: editing?.id ?? crypto.randomUUID(),
      kind,
      label,
      amountInCentavos,
      date,
    } satisfies BudgetEntry;
    update((current) => ({
      ...current,
      budgetEntries: editing
        ? (current.budgetEntries ?? []).map((item) =>
            item.id === entry.id ? entry : item,
          )
        : [entry, ...(current.budgetEntries ?? [])],
    }));
    setMonth(date.slice(0, 7));
    setNotice(editing ? "Transaction updated." : "Transaction added.");
    closeEditor();
  }

  function remove(id: string) {
    update((current) => ({
      ...current,
      budgetEntries: (current.budgetEntries ?? []).filter(
        (entry) => entry.id !== id,
      ),
    }));
    setConfirmDelete("");
    if (editing?.id === id) closeEditor();
    else addButton.current?.focus();
    setNotice("Transaction deleted.");
  }

  return (
    <section
      className="panel overview-panel student-budget"
      aria-labelledby="student-budget-heading"
    >
      <header className="student-budget-heading">
        <h2 id="student-budget-heading">
          <Wallet size={20} aria-hidden="true" /> Student budget
        </h2>
        <button
          ref={addButton}
          type="button"
          className="btn primary"
          aria-expanded={editor === "new"}
          onClick={() => {
            setEditor("new");
            setError("");
          }}
        >
          Add transaction
        </button>
      </header>
      <Field label="Budget month">
        <input
          type="month"
          value={month}
          onChange={(event) => {
            if (event.currentTarget.value) setMonth(event.currentTarget.value);
          }}
        />
      </Field>
      <dl className="student-budget-totals">
        <div>
          <dt>Income</dt>
          <dd>{pesos.format(income / 100)}</dd>
        </div>
        <div>
          <dt>Expenses</dt>
          <dd>{pesos.format(expenses / 100)}</dd>
        </div>
        <div>
          <dt>Monthly balance</dt>
          <dd>{pesos.format((income - expenses) / 100)}</dd>
        </div>
      </dl>
      {editor && (
        <form
          key={editing?.id ?? "new"}
          className="form student-budget-form"
          onSubmit={save}
        >
          <h3>{editing ? "Edit transaction" : "New transaction"}</h3>
          <div className="student-budget-fields">
            <Field label="Type">
              <select
                ref={typeInput}
                name="kind"
                defaultValue={editing?.kind ?? "expense"}
              >
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
            </Field>
            <Field label="Description">
              <input
                name="label"
                placeholder="e.g. Allowance or lunch"
                defaultValue={editing?.label}
                maxLength={80}
                required
              />
            </Field>
            <Field label="Amount (PHP)">
              <input
                name="amount"
                inputMode="decimal"
                defaultValue={
                  editing ? (editing.amountInCentavos / 100).toFixed(2) : ""
                }
                maxLength={9}
                required
              />
            </Field>
            <Field label="Date">
              <input
                name="date"
                type="date"
                defaultValue={
                  editing?.date ??
                  (month === dateKey().slice(0, 7) ? dateKey() : `${month}-01`)
                }
                required
              />
            </Field>
          </div>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="row wrap">
            <button className="btn primary" type="submit">
              Save transaction
            </button>
            <button className="btn" type="button" onClick={closeEditor}>
              Cancel
            </button>
          </div>
        </form>
      )}
      <p className="sr-only" role="status">
        {notice}
      </p>
      {entries.length ? (
        <ul className="student-budget-ledger" aria-label="Transactions">
          {entries.map((entry) => (
            <li key={entry.id}>
              <div>
                <strong>{entry.label}</strong>
                <small>
                  {entry.kind === "income" ? "Income" : "Expense"} ·{" "}
                  {displayDate(entry.date)}
                </small>
              </div>
              <span>
                {pesos.format(
                  ((entry.kind === "income" ? 1 : -1) *
                    entry.amountInCentavos) /
                    100,
                )}
              </span>
              <div className="row wrap">
                {confirmDelete === entry.id ? (
                  <>
                    <button
                      type="button"
                      className="btn small danger"
                      aria-label={`Confirm deletion of ${entry.label}`}
                      onClick={() => remove(entry.id)}
                    >
                      Confirm delete
                    </button>
                    <button
                      type="button"
                      className="btn small"
                      onClick={() => setConfirmDelete("")}
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      className="btn small"
                      aria-label={`Edit ${entry.label}`}
                      onClick={() => {
                        setEditor(entry);
                        setError("");
                      }}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn small"
                      aria-label={`Delete ${entry.label}`}
                      onClick={() => setConfirmDelete(entry.id)}
                    >
                      Delete
                    </button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="helper">No transactions for this month.</p>
      )}
    </section>
  );
}
