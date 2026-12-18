package installer

import (
	"encoding/json"
	"errors"
)

const (
	MaxArchiveBytes  = 32 * 1024 * 1024
	MaxTotalBytes    = 64 * 1024 * 1024
	MaxFileBytes     = 16 * 1024 * 1024
	MaxManifestBytes = 256 * 1024
	MaxFiles         = 2000

	SupportedSDKVersion = "0.1.0"
)

var (
	ErrInvalidArtifact = errors.New("invalid plugin artifact")
	ErrVersionExists   = errors.New("plugin version already exists")
	ErrNotInstalled    = errors.New("plugin version not installed")
	ErrIncompatible    = errors.New("incompatible plugin")
)

type ManifestValidator interface {
	ValidateManifest(value json.RawMessage) error
}

type Installation struct {
	Manifest    json.RawMessage `json:"manifest"`
	SHA256      string          `json:"sha256"`
	InstalledAt string          `json:"installedAt"`
}

type InstalledVersion struct {
	Installation
	Active bool `json:"active"`
}

type ActivationRequest struct {
	PluginID string `json:"pluginId"`
	Version  string `json:"version"`
}

type CatalogState struct {
	Installed []InstalledVersion `json:"installed"`

	Active []json.RawMessage `json:"active"`
}
