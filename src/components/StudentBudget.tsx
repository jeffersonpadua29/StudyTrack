import { useEffect, useRef, useState, type FormEvent } from "react";
import { Wallet } from "lucide-react";
import { dateKey, displayDate } from "../lib/dates";
import { useApp } from "../state/AppContext";
import type { BudgetEntry } from "../types";
import { Field, PageHeading, SectionHeading } from "./ui";

const pesos = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
});

const categories = [
  "Allowance",
  "Work",
  "Food",
  "Transport",
  "School",
  "Bills",
  "Other",
];
const currency = (centavos: number) => pesos.format(centavos / 100);

function monthlyBudget(entries: BudgetEntry[], month: string) {
  const transactions = entries.filter(
    (entry) => entry.date.slice(0, 7) === month,
  );
  let income = 0;
  let expenses = 0;
  const spending = new Map<string, number>();
  for (const entry of transactions) {
    if (entry.kind === "income") {
      income += entry.amountInCentavos;
    } else {
      expenses += entry.amountInCentavos;
      const category = entry.category || "Other";
      spending.set(
        category,
        (spending.get(category) ?? 0) + entry.amountInCentavos,
      );
    }
  }
  return { transactions, income, expenses, spending };
}

function parseAmount(value: FormDataEntryValue | null) {
  const amount = String(value ?? "").trim();
  if (!/^\d{1,6}(?:\.\d{1,2})?$/.test(amount)) return 0;
  const [whole, fraction = ""] = amount.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}

function BudgetTotals({
  income,
  expenses,
}: {
  income: number;
  expenses: number;
}) {
  return (
    <dl className="student-budget-totals">
      <div>
        <dt>Income</dt>
        <dd>{currency(income)}</dd>
      </div>
      <div>
        <dt>Expenses</dt>
        <dd>{currency(expenses)}</dd>
      </div>
      <div>
        <dt>Monthly balance</dt>
        <dd>{currency(income - expenses)}</dd>
      </div>
    </dl>
  );
}

export function BudgetSummary() {
  const { data } = useApp();
  const month = dateKey().slice(0, 7);
  const { income, expenses } = monthlyBudget(data.budgetEntries ?? [], month);
  return (
    <section className="panel overview-panel dashboard-budget">
      <SectionHeading
        title="Student budget"
        to="/budget"
        action="Open budget"
      />
      <BudgetTotals income={income} expenses={expenses} />
    </section>
  );
}

export default function StudentBudget() {
  const { data, update } = useApp();
  const [month, setMonth] = useState(() => dateKey().slice(0, 7));
  const [editor, setEditor] = useState<BudgetEntry | "new">();
  const [confirmDelete, setConfirmDelete] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [limitError, setLimitError] = useState("");
  const addButton = useRef<HTMLButtonElement>(null);
  const typeInput = useRef<HTMLSelectElement>(null);
  useEffect(() => {
    if (editor) typeInput.current?.focus();
  }, [editor]);
  const { transactions, income, expenses, spending } = monthlyBudget(
    data.budgetEntries ?? [],
    month,
  );
  const limit = data.budgetLimits?.[month] ?? 0;
  const entries = transactions
    .filter((entry) => filter === "all" || entry.kind === filter)
    .filter((entry) =>
      `${entry.label} ${entry.category || "Other"}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
    )
    .sort((first, second) => second.date.localeCompare(first.date));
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
    const category = String(values.get("category") ?? "");
    const amountInCentavos = parseAmount(values.get("amount"));
    const date = String(values.get("date") ?? "");
    if (
      (kind !== "income" && kind !== "expense") ||
      !label ||
      label.length > 80 ||
      !categories.includes(category) ||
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
      category,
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
    setFilter("all");
    setQuery("");
    setNotice(editing ? "Transaction updated." : "Transaction added.");
    closeEditor();
  }

  function saveLimit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amount = new FormData(event.currentTarget).get("limit");
    const nextLimit = parseAmount(amount);
    if (String(amount ?? "").trim() && !nextLimit) {
      setLimitError(
        "Enter a positive spending limit in pesos with up to two decimal places.",
      );
      return;
    }
    update((current) => {
      const budgetLimits = { ...current.budgetLimits };
      if (nextLimit) budgetLimits[month] = nextLimit;
      else delete budgetLimits[month];
      return { ...current, budgetLimits };
    });
    setLimitError("");
    setNotice(nextLimit ? "Spending limit saved." : "Spending limit removed.");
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
    <>
      <PageHeading
        title="Student budget"
        description="Track your income, expenses, and monthly spending limit."
      />
      <section
        className="panel overview-panel student-budget"
        aria-labelledby="student-budget-heading"
      >
        <header className="student-budget-heading">
          <h2 id="student-budget-heading">
            <Wallet size={20} aria-hidden="true" /> Monthly budget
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
              if (event.currentTarget.value) {
                setMonth(event.currentTarget.value);
                setLimitError("");
                setConfirmDelete("");
              }
            }}
          />
        </Field>
        <BudgetTotals income={income} expenses={expenses} />
        <div className="student-budget-insights">
          <section aria-labelledby="budget-limit-heading">
            <h3 id="budget-limit-heading">Spending limit</h3>
            {limit > 0 && (
              <>
                <progress
                  aria-label="Monthly spending limit used"
                  max={limit}
                  value={Math.min(expenses, limit)}
                />
                <p>
                  {expenses > limit
                    ? `${currency(expenses - limit)} over the limit`
                    : `${currency(limit - expenses)} left to spend`}
                </p>
              </>
            )}
            <form key={month} onSubmit={saveLimit} className="form">
              <Field
                label="Monthly limit (PHP)"
                hint="Leave blank and save to remove the limit."
              >
                <input
                  name="limit"
                  inputMode="decimal"
                  maxLength={9}
                  defaultValue={limit ? (limit / 100).toFixed(2) : ""}
                />
              </Field>
              <button type="submit" className="btn small">
                Save limit
              </button>
              {limitError && (
                <p className="error" role="alert">
                  {limitError}
                </p>
              )}
            </form>
          </section>
          <section aria-labelledby="budget-spending-heading">
            <h3 id="budget-spending-heading">Spending by category</h3>
            {spending.size ? (
              <dl className="budget-breakdown">
                {[...spending]
                  .sort((first, second) => second[1] - first[1])
                  .map(([category, total]) => (
                    <div key={category}>
                      <dt>{category}</dt>
                      <dd>{currency(total)}</dd>
                    </div>
                  ))}
              </dl>
            ) : (
              <p className="helper">No expenses for this month.</p>
            )}
          </section>
        </div>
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
              <Field label="Category">
                <select
                  name="category"
                  defaultValue={editing?.category || "Other"}
                >
                  {categories.map((category) => (
                    <option key={category}>{category}</option>
                  ))}
                </select>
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
                    (month === dateKey().slice(0, 7)
                      ? dateKey()
                      : `${month}-01`)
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
        <div className="student-budget-fields" aria-label="Filter transactions">
          <Field label="Find transactions">
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.currentTarget.value)}
            />
          </Field>
          <Field label="Transaction type">
            <select
              value={filter}
              onChange={(event) => setFilter(event.currentTarget.value)}
            >
              <option value="all">All transactions</option>
              <option value="income">Income</option>
              <option value="expense">Expenses</option>
            </select>
          </Field>
        </div>
        {entries.length ? (
          <ul className="student-budget-ledger" aria-label="Transactions">
            {entries.map((entry) => (
              <li key={entry.id}>
                <div>
                  <strong>{entry.label}</strong>
                  <small>
                    {entry.kind === "income" ? "Income" : "Expense"} ·{" "}
                    {entry.category || "Other"} · {displayDate(entry.date)}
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
          <p className="helper">
            {transactions.length
              ? "No transactions match these filters."
              : "No transactions for this month."}
          </p>
        )}
      </section>
    </>
  );
}
