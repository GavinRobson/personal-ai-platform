import {
  ThemeSchema,
  ThemeHistorySchema,
  type Theme,
  type ConfigHistory,
} from "@personal-ai/contracts";

import { defaultTheme } from "@personal-ai/ui";

import {
  createLocalConfigStorage,
  createRevision,
} from "../configuration/configStorage";

function migrateThemeHistory(): ConfigHistory<Theme> | null {
  const storedHistory = localStorage.getItem("personal-ai:theme-history");

  if (storedHistory) {
    try {
      const result = ThemeHistorySchema.safeParse(JSON.parse(storedHistory));

      if (result.success) {
        return {
          version: 1,

          revisions: result.data.revisions.map(({ theme, ...revision }) => ({
            ...revision,
            value: theme,
          })),
        };
      }
    } catch {
      // Try the original single-theme format.
    }
  }

  const legacyTheme = localStorage.getItem("personal-ai:active-theme");

  if (legacyTheme) {
    const result = ThemeSchema.safeParse(JSON.parse(legacyTheme));

    if (result.success) {
      return {
        version: 1,

        revisions: [createRevision(result.data, "initial")],
      };
    }
  }

  return null;
}

export const themeStorage = createLocalConfigStorage({
  key: "personal-ai:config:theme",

  schema: ThemeSchema,

  defaultValue: defaultTheme,

  migrate: migrateThemeHistory,
});
