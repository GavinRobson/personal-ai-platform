import { useState } from "react";

import type { z } from "zod";

import {
  MAX_CONFIG_REVISIONS,
  type ConfigCandidate,
  type ConfigHistory,
} from "@personal-ai/contracts";

import { createRevision, type ConfigStorage } from "./configStorage";

interface VersionedConfigOptions<T> {
  schema: z.ZodType<T>;
  storage: ConfigStorage<T>;
  initialHistory: ConfigHistory<T>;
}

export function useVersionedConfig<T>({
  schema,
  storage,
  initialHistory,
}: VersionedConfigOptions<T>) {
  const [history, setHistory] = useState(initialHistory);

  const [candidate, setCandidate] = useState<ConfigCandidate<T> | null>(null);

  const [error, setError] = useState<string | null>(null);

  const committedRevision = history.revisions[0];

  const committed = committedRevision.value;

  const effective = candidate?.value ?? committed;

  function preview(
    input: unknown,
    reason: "selection" | "custom" = "custom",
  ): boolean {
    const result = schema.safeParse(input);

    if (!result.success) {
      setError("Invalid configuration.");

      return false;
    }

    setCandidate({
      id: crypto.randomUUID(),
      baseRevisionId: committedRevision.id,
      value: result.data,
      reason,
    });

    setError(null);

    return true;
  }

  function accept(candidateId: string): boolean {
    if (!candidate || candidate.id !== candidateId) {
      setError("This preview is no longer active.");

      return false;
    }

    if (candidate.baseRevisionId !== committedRevision.id) {
      setError("The committed configuration has changed.");

      return false;
    }

    try {
      const validated = schema.parse(candidate.value);

      const revision = createRevision(
        validated,
        candidate.reason,
        candidate.restoredFrom,
      );

      const nextHistory: ConfigHistory<T> = {
        version: 1,

        revisions: [revision, ...history.revisions].slice(
          0,
          MAX_CONFIG_REVISIONS,
        ),
      };

      // Persist first. Publish only after success.
      storage.save(nextHistory);

      setHistory(nextHistory);
      setCandidate(null);
      setError(null);

      return true;
    } catch (error) {
      console.error("Configuration commit failed:", error);

      setError("Unable to save configuration.");

      return false;
    }
  }

  function cancel() {
    setCandidate(null);
    setError(null);
  }

  function restore(revisionId: string): boolean {
    const revision = history.revisions.find((item) => item.id === revisionId);

    if (!revision) {
      setError("Revision not found.");

      return false;
    }

    const result = schema.safeParse(revision.value);

    if (!result.success) {
      setError("This revision is no longer valid.");

      return false;
    }

    setCandidate({
      id: crypto.randomUUID(),
      baseRevisionId: committedRevision.id,
      value: result.data,
      reason: "restore",
      restoredFrom: revision.id,
    });

    setError(null);

    return true;
  }

  return {
    committed,
    committedRevision,
    effective,
    candidate,
    revisions: history.revisions,
    error,
    preview,
    accept,
    cancel,
    restore,
  };
}
