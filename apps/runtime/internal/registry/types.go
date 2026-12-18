package registry

import "encoding/json"

type ManifestIdentity struct {
	PluginID   string `json:"pluginId"`
	Version    string `json:"version"`
	Entrypoint string `json:"entrypoint"`
}

type InstalledPlugin struct {
	Manifest json.RawMessage `json:"manifest"`
}

type Registry struct {
	Version int               `json:"version"`
	Plugins []InstalledPlugin `json:"plugins"`
}

type CatalogPlugin struct {
	Manifest json.RawMessage `json:"manifest"`
	EntryURL string          `json:"entryUrl"`
}
