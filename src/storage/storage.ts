import type { AppDataDocument } from "../types";
import { LocalStorageStorage } from "./localStorage";
import {
  createSupabaseBrowserClient,
  SupabaseUserDataStorage,
} from "./supabase";

/**
 * Unified storage contract. Implementations may sync to cloud, cache locally, or both.
 * `any` matches the requested public API surface for gradual SaaS typing.
 */
export interface Storage {
  getData(): Promise<any>;
  saveData(data: any): Promise<void>;
  exportData(): string;
  importData(json: string): void;
}

/**
 * Hybrid strategy:
 * - Always read/write a durable local cache (fast, offline-first).
 * - When Supabase is configured **and** the user has a session, attempt remote read on getData
 *   and remote write after local persist on saveData.
 * - On remote failure or missing session, behavior degrades to local-only (no user-visible error required).
 */
export class HybridStorage implements Storage {
  private readonly local = new LocalStorageStorage();
  private readonly remote: SupabaseUserDataStorage | null;

  constructor() {
    const client = createSupabaseBrowserClient();
    this.remote = client ? new SupabaseUserDataStorage(client) : null;
  }

  async getData(): Promise<AppDataDocument> {
    const localDoc = await this.local.getData();

    if (!this.remote) return localDoc;

    try {
      const ok = await this.remote.hasSession();
      if (!ok) return localDoc;

      let remoteDoc: AppDataDocument;
      try {
        remoteDoc = await this.remote.getData();
      } catch (e) {
        if (e instanceof Error && e.message === "NO_REMOTE_ROW") {
          return localDoc;
        }
        throw e;
      }

      const lt = new Date(localDoc.updatedAt).getTime();
      const rt = new Date(remoteDoc.updatedAt).getTime();
      if (rt > lt) {
        await this.local.saveData(remoteDoc);
        return remoteDoc;
      }
      if (lt > rt) {
        try {
          await this.remote.saveData(localDoc);
        } catch {
          /* keep local */
        }
        return localDoc;
      }
      return localDoc;
    } catch {
      return localDoc;
    }
  }

  async saveData(data: any): Promise<void> {
    const now = new Date().toISOString();
    const doc: AppDataDocument = {
      ...(data as AppDataDocument),
      updatedAt: now,
    };

    await this.local.saveData(doc);

    if (!this.remote) return;

    try {
      const ok = await this.remote.hasSession();
      if (!ok) return;
      await this.remote.saveData(doc);
    } catch {
      /* local cache already updated — cloud sync can retry on next save */
    }
  }

  exportData(): string {
    return this.local.exportData();
  }

  importData(json: string): void {
    this.local.importData(json);
    void (async () => {
      const doc = await this.local.getData();
      if (!this.remote) return;
      try {
        if (!(await this.remote.hasSession())) return;
        await this.remote.saveData(doc);
      } catch {
        /* remote optional */
      }
    })();
  }
}

export function createAppStorage(): Storage {
  return new HybridStorage();
}

export function createLocalOnlyStorage(): Storage {
  return new LocalStorageStorage();
}

export { createEmptyDocument, parseAppDataDocument } from "../types";
export type { AppDataDocument, SalaryFormState } from "../types";
