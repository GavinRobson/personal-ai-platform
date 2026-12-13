import { createPlugin } from "@personal-ai/sdk";

const params = new URLSearchParams(window.location.search);

const nonce = params.get("nonce");

export const plugin = nonce
  ? createPlugin({
    pluginId: "stopwatch",
    nonce,
    hostOrigin: "http://127.0.0.1:8080",
  })
  : null;

