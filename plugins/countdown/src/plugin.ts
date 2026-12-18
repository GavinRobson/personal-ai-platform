import { createPlugin } from "@personal-ai/sdk";

const nonce = new URLSearchParams(window.location.search).get("nonce");

export const plugin = nonce
  ? createPlugin({
      pluginId: "countdown",
      nonce,
      hostOrigin: "http://127.0.0.1:8080",
    })
  : null;
