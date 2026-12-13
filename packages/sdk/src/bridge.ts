import {
  SDK_VERSION,
  PluginReadyMessageSchema,
  validateHostMessage,
  type PluginReadyMessage,
  type Theme,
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

  function onThemeChange(callback: (theme: Theme) => void): () => void {
    function handleMessage(e: MessageEvent) {
      if (e.source !== window.parent) return;

      if (e.origin !== options.hostOrigin) return;

      const result = validateHostMessage(e.data);

      if (!result.success) return;

      const message = result.data;

      if (message.nonce !== options.nonce) return;

      if (message.type === "theme.updated") {
        callback(message.theme);
      }
    }

    window.addEventListener("message", handleMessage);

    return () => {
      window.removeEventListener("message", handleMessage);
    };
  }

  return {
    ready,
    onThemeChange,
  };
}
