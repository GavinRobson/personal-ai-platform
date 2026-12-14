import { WorkspaceSchema } from "@personal-ai/contracts";

export const defaultWorkspace = WorkspaceSchema.parse({
  version: 1,

  defaultPageId: "home",

  pages: [
    {
      id: "home",
      name: "Home",

      layout: {
        type: "grid",
        columns: 2,
      },

      instances: [
        {
          instanceId: "home-clock",
          pluginId: "clock",
          surfaceId: "default",
        },
        {
          instanceId: "home-stopwatch",
          pluginId: "stopwatch",
          surfaceId: "default",
        },
      ],
    },
    {
      id: "stopwatch",
      name: "Stopwatch",

      layout: {
        type: "fullscreen",
      },

      instances: [
        {
          instanceId: "fullscreen-stopwatch",
          pluginId: "stopwatch",
          surfaceId: "default",
        },
      ],
    },
  ],
});
