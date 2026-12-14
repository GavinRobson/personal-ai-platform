import type { z } from "zod";

import {
  createConfigHistorySchema,
  type ConfigHistory,
  type ConfigRevision,
  type ConfigRevisionReason,
} from "@personal-ai/contracts";

export interface ConfigStorage<T> {
  load: () => ConfigHistory<T>;
  save: (history: ConfigHistory<T>) => void;
}

export function createRevision<T>(
  value: T,
  reason: ConfigRevisionReason,
  restoredFrom?: string,
): ConfigRevision<T> {
  return {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    value,
    reason,
    ...(restoredFrom ? { restoredFrom } : {}),
  };
}

interface LocalStorageOptions<T> {
  key: string;
  schema: z.ZodType<T>;
  defaultValue: T;

  migrate?: () => ConfigHistory<T> | null;
}

export function createLocalConfigStorage<T>({
  key,
  schema,
  defaultValue,
  migrate,
}: LocalStorageOptions<T>): ConfigStorage<T> {
  const historySchema = createConfigHistorySchema(schema);

  function load(): ConfigHistory<T> {
    try {
      const stored = localStorage.getItem(key);

      if (stored) {
        const result = historySchema.safeParse(JSON.parse(stored));

        if (result.success) {
          return result.data as ConfigHistory<T>;
        }
      }
    } catch {
      // Continue to migration or fallback.
    }

    try {
      const migrated = migrate?.();

      if (migrated) {
        const result = historySchema.safeParse(migrated);

        if (result.success) {
          return result.data as ConfigHistory<T>;
        }
      }
    } catch {
      // Continue to default configuration.
    }

    return {
      version: 1,
      revisions: [createRevision(schema.parse(defaultValue), "initial")],
    };
  }

  function save(history: ConfigHistory<T>): void {
    const validated = historySchema.parse(history);

    localStorage.setItem(key, JSON.stringify(validated));
  }

  return {
    load,
    save,
  };
}
