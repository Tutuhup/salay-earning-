/** Schema version for future migrations / SaaS evolution */
export const SCHEMA_VERSION = 1;

export interface SalaryFormState {
  monthly: string;
  daily: string;
  start: string;
  end: string;
}

/** Canonical persisted document: every record carries id + timestamps */
export interface AppDataDocument {
  id: string;
  createdAt: string;
  updatedAt: string;
  version: number;
  form: SalaryFormState;
}

export function createEmptyDocument(): AppDataDocument {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    createdAt: now,
    updatedAt: now,
    version: SCHEMA_VERSION,
    form: { monthly: "", daily: "", start: "09:00", end: "18:00" },
  };
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export function parseAppDataDocument(raw: unknown): AppDataDocument {
  if (!isRecord(raw)) throw new Error("Invalid JSON: root must be an object");

  const id = typeof raw.id === "string" && raw.id.length > 0 ? raw.id : crypto.randomUUID();
  const createdAt =
    typeof raw.createdAt === "string" ? raw.createdAt : new Date().toISOString();
  const updatedAt =
    typeof raw.updatedAt === "string" ? raw.updatedAt : new Date().toISOString();
  const version =
    typeof raw.version === "number" && Number.isFinite(raw.version)
      ? raw.version
      : SCHEMA_VERSION;

  const formRaw = raw.form;
  if (!isRecord(formRaw)) throw new Error("Invalid JSON: missing form object");

  const form: SalaryFormState = {
    monthly: typeof formRaw.monthly === "string" ? formRaw.monthly : "",
    daily: typeof formRaw.daily === "string" ? formRaw.daily : "",
    start: typeof formRaw.start === "string" ? formRaw.start : "09:00",
    end: typeof formRaw.end === "string" ? formRaw.end : "18:00",
  };

  return { id, createdAt, updatedAt, version, form };
}
