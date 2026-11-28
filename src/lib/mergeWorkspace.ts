import type { AppData } from "../types";

type Fields = Record<string, unknown>;
type RecordWithId = Fields & { id: string };

function fields(value: unknown): value is Fields {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function records(value: unknown): value is RecordWithId[] {
  return (
    Array.isArray(value) &&
    value.every((entry) => fields(entry) && typeof entry.id === "string")
  );
}

function equal(first: unknown, second: unknown) {
  return first === second || JSON.stringify(first) === JSON.stringify(second);
}

function merge(base: unknown, local: unknown, remote: unknown): unknown {
  if (equal(base, local)) return remote;
  if (equal(base, remote) || equal(local, remote)) return local;
  if (
    records(local) &&
    records(remote) &&
    (base === undefined || records(base))
  ) {
    const previous = new Map((base ?? []).map((entry) => [entry.id, entry]));
    const pending = new Map(local.map((entry) => [entry.id, entry]));
    const latest = new Map(remote.map((entry) => [entry.id, entry]));
    return [...new Set([...latest.keys(), ...pending.keys()])]
      .map((id) => {
        // An edit to an existing item must not restore an item deleted elsewhere.
        if (previous.has(id) && (!pending.has(id) || !latest.has(id)))
          return undefined;
        return merge(previous.get(id), pending.get(id), latest.get(id));
      })
      .filter((entry) => entry !== undefined);
  }
  if (fields(local) && fields(remote) && (base === undefined || fields(base))) {
    return Object.fromEntries(
      [...new Set([...Object.keys(remote), ...Object.keys(local)])]
        .map((key) => [key, merge(base?.[key], local[key], remote[key])])
        .filter(([, value]) => value !== undefined),
    );
  }
  return local;
}

export function mergeWorkspace(base: AppData, local: AppData, remote: AppData) {
  return merge(base, local, remote) as AppData;
}
