import type { AppDataDocument } from "../types";
import { createEmptyDocument, parseAppDataDocument } from "../types";

const DOC_KEY = "salary-earning-agent-doc-v2";
/** Legacy flat shape from v1 single-file HTML */
const LEGACY_KEY = "salary-earning-agent-v1";

function readRaw(key: string): string | null {
  try {
    return globalThis.localStorage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function writeRaw(key: string, value: string): void {
  globalThis.localStorage?.setItem(key, value);
}

function migrateLegacyIfNeeded(): AppDataDocument | null {
  const legacy = readRaw(LEGACY_KEY);
  if (!legacy) return null;
  try {
    const o = JSON.parse(legacy) as Record<string, unknown>;
    const now = new Date().toISOString();
    const doc: AppDataDocument = {
      id: crypto.randomUUID(),
      createdAt: now,
      updatedAt: now,
      version: 1,
      form: {
        monthly: typeof o.monthly === "string" ? o.monthly : "",
        daily: typeof o.daily === "string" ? o.daily : "",
        start: typeof o.start === "string" ? o.start : "09:00",
        end: typeof o.end === "string" ? o.end : "18:00",
      },
    };
    writeRaw(DOC_KEY, JSON.stringify(doc));
    return doc;
  } catch {
    return null;
  }
}

/**
 * Browser localStorage implementation of the unified Storage contract.
 * Serves as offline cache and default backend when cloud is unavailable.
 */
export class LocalStorageStorage {
  async getData(): Promise<AppDataDocument> {
    const raw = readRaw(DOC_KEY);
    if (!raw) {
      const migrated = migrateLegacyIfNeeded();
      if (migrated) return migrated;
      const empty = createEmptyDocument();
      writeRaw(DOC_KEY, JSON.stringify(empty));
      return empty;
    }
    try {
      return parseAppDataDocument(JSON.parse(raw));
    } catch {
      const fresh = createEmptyDocument();
      writeRaw(DOC_KEY, JSON.stringify(fresh));
      return fresh;
    }
  }

  async saveData(data: any): Promise<void> {
    const now = new Date().toISOString();
    const next: AppDataDocument = {
      ...(data as AppDataDocument),
      updatedAt: now,
    };
    writeRaw(DOC_KEY, JSON.stringify(next));
  }

  /** Synchronous snapshot for export (contract requires sync string). */
  exportData(): string {
    const raw = readRaw(DOC_KEY);
    if (!raw) {
      const empty = createEmptyDocument();
      writeRaw(DOC_KEY, JSON.stringify(empty));
      return JSON.stringify(empty, null, 2);
    }
    try {
      const doc = parseAppDataDocument(JSON.parse(raw));
      return JSON.stringify(doc, null, 2);
    } catch {
      const fresh = createEmptyDocument();
      return JSON.stringify(fresh, null, 2);
    }
  }

  importData(json: string): void {
    const doc = parseAppDataDocument(JSON.parse(json));
    const stamped: AppDataDocument = {
      ...doc,
      updatedAt: new Date().toISOString(),
    };
    writeRaw(DOC_KEY, JSON.stringify(stamped));
  }
}
