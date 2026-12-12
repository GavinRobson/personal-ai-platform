import {
  SDK_VERSION,
  PluginReadyMessageSchema,
  type PluginReadyMessage,
} from "@personal-ai/contracts";

export interface PluginOptions {
  pluginId: string;
  nonce: string;
  hostOrigin: string;
}

export function createPlugin(options: PluginOptions) {
  function ready(): void {
    const message: PluginReadyMessage = {
      type: "plugin.ready",
      pluginId: options.pluginId,
      sdkVersion: SDK_VERSION,
      nonce: options.nonce,
    };

    const validated = PluginReadyMessageSchema.parse(message);

    window.parent.postMessage(validated, options.hostOrigin);
  }

  return {
    ready,
  };
}
