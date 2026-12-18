import { useRef, useState } from "react";

import type { z } from "zod";

import type { ConfigCandidate, ConfigHistory } from "@personal-ai/contracts";

import { isConfigurationConflict } from "./configApi";
import type { RuntimeConfigStorage } from "./configStorage";

interface VersionedConfigOptions<T> {
  schema: z.ZodType<T>;
  storage: RuntimeConfigStorage<T>;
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

  const [isSaving, setIsSaving] = useState(false);

  const savingRef = useRef(false);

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

  async function reload(): Promise<boolean> {
    try {
      setHistory(await storage.load());
      setError(null);
      return true;
    } catch (error) {
      console.error("Configuration reload failed:", error);
      setError("Unable to reload configuration.");
      return false;
    }
  }

  async function accept(candidateId: string): Promise<boolean> {
    if (savingRef.current) return false;

    if (!candidate || candidate.id !== candidateId) {
      setError("This preview is no longer active.");

      return false;
    }

    if (candidate.baseRevisionId !== committedRevision.id) {
      setError("The committed configuration has changed.");

      return false;
    }

    savingRef.current = true;
    setIsSaving(true);

    try {
      schema.parse(candidate.value);
      const authoritativeHistory = await storage.commit(candidate);

      setHistory(authoritativeHistory);
      setCandidate(null);
      setError(null);

      return true;
    } catch (error) {
      console.error("Configuration commit failed:", error);

      if (isConfigurationConflict(error)) {
        try {
          setHistory(await storage.load());
        } catch (reloadError) {
          console.error("Configuration conflict reload failed:", reloadError);
        }
        setError("The committed configuration has changed. Review and retry.");
      } else {
        setError("Unable to save configuration.");
      }

      return false;
    } finally {
      savingRef.current = false;
      setIsSaving(false);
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
    isSaving,
    preview,
    accept,
    cancel,
    restore,
    reload,
  };
}
