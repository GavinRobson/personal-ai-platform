export const environment = {
  showDevTools: import.meta.env.VITE_SHOW_DEV_TOOLS === "true",
  pluginAssetOrigin:
    import.meta.env.VITE_PLUGIN_ASSET_ORIGIN ?? "http://127.0.0.1:8082",
} as const;
