import { WorkspaceSchema } from "@personal-ai/contracts";

import { createLocalConfigStorage } from "../configuration/configStorage";

import { defaultWorkspace } from "./defaultWorkspace";

export const workspaceStorage = createLocalConfigStorage({
  key: "personal-ai:config:workspace",

  schema: WorkspaceSchema,

  defaultValue: defaultWorkspace,
});
