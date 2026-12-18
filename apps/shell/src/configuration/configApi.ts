import type { z } from "zod";

import {
  createConfigHistorySchema,
  type ConfigCandidate,
  type ConfigHistory,
} from "@personal-ai/contracts";

export type ConfigurationDomain = "theme" | "workspace";

export class ConfigurationApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ConfigurationApiError";
    this.status = status;
  }
}

export function isConfigurationNotInitialized(error: unknown): boolean {
  return (
    error instanceof ConfigurationApiError &&
    error.status === 404 &&
    error.message === "configuration not initialized"
  );
}

export function isConfigurationConflict(error: unknown): boolean {
  return error instanceof ConfigurationApiError && error.status === 409;
}

async function requestConfiguration<T>(
  domain: ConfigurationDomain,
  schema: z.ZodType<T>,
  path = "",
  body?: unknown,
): Promise<ConfigHistory<T>> {
  const endpoint = `/api/v1/config/${domain}${path}`;
  const response = await fetch(endpoint, {
    method: body === undefined ? "GET" : "POST",
    ...(body === undefined
      ? {}
      : {
          headers: {
            "Content-Type": "application/json",
            "X-PAI-Client": "shell",
          },
          body: JSON.stringify(body),
        }),
  });

  const payload: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      payload &&
      typeof payload === "object" &&
      "error" in payload &&
      typeof payload.error === "string"
        ? payload.error
        : `Configuration request failed with HTTP ${response.status}.`;

    throw new ConfigurationApiError(message, response.status);
  }

  return createConfigHistorySchema(schema).parse(payload) as ConfigHistory<T>;
}

export function loadConfiguration<T>(
  domain: ConfigurationDomain,
  schema: z.ZodType<T>,
): Promise<ConfigHistory<T>> {
  return requestConfiguration(domain, schema);
}

export function initializeRuntimeConfiguration<T>(
  domain: ConfigurationDomain,
  schema: z.ZodType<T>,
  history: ConfigHistory<T>,
): Promise<ConfigHistory<T>> {
  return requestConfiguration(domain, schema, "/initialize", history);
}

export function commitConfiguration<T>(
  domain: ConfigurationDomain,
  schema: z.ZodType<T>,
  candidate: ConfigCandidate<T>,
): Promise<ConfigHistory<T>> {
  return requestConfiguration(domain, schema, "/commit", {
    baseRevisionId: candidate.baseRevisionId,
    value: candidate.value,
    reason: candidate.reason,
    ...(candidate.restoredFrom ? { restoredFrom: candidate.restoredFrom } : {}),
  });
}
