import type { ConfigHistory } from "@personal-ai/contracts";

import {
  isConfigurationConflict,
  isConfigurationNotInitialized,
} from "./configApi";
import type { ConfigStorage, RuntimeConfigStorage } from "./configStorage";

export async function initializeConfiguration<T>(
  runtimeStorage: RuntimeConfigStorage<T>,
  legacyStorage: ConfigStorage<T>,
): Promise<ConfigHistory<T>> {
  try {
    return await runtimeStorage.load();
  } catch (error) {
    if (!isConfigurationNotInitialized(error)) throw error;
  }

  const legacyHistory = legacyStorage.load();

  try {
    return await runtimeStorage.initialize(legacyHistory);
  } catch (error) {
    if (isConfigurationConflict(error)) return runtimeStorage.load();

    throw error;
  }
}
