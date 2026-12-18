package installer

import (
	"encoding/json"
	"fmt"
	"strings"

	"personal-ai-platform/runtime/internal/registry"
)

type Surface struct {
	ID   string `json:"id"`
	Type string `json:"type"`
}

type Manifest struct {
	registry.ManifestIdentity
	SDKVersion  string            `json:"sdkVersion"`
	Permissions []json.RawMessage `json:"permissions"`
	Surfaces    []Surface         `json:"surfaces"`
}

func ValidateManifest(validator ManifestValidator, raw json.RawMessage) (Manifest, error) {
	var manifest Manifest

	if err := validator.ValidateManifest(raw); err != nil {
		return manifest, fmt.Errorf("%w: %v", ErrInvalidArtifact, err)
	}

	identity, err := registry.Identity(raw)

	if err != nil {
		return manifest, fmt.Errorf("%w: %v", ErrInvalidArtifact, err)
	}

	if err := json.Unmarshal(raw, &manifest); err != nil {
		return manifest, fmt.Errorf("%w: %v", ErrInvalidArtifact, err)
	}

	manifest.ManifestIdentity = identity

	if manifest.SDKVersion != SupportedSDKVersion {
		return manifest, fmt.Errorf("%w: SDK version %s is unsupported", ErrIncompatible, manifest.SDKVersion)
	}

	if len(manifest.Permissions) != 0 {
		return manifest, fmt.Errorf("%w: plugin permissions are not supported yet", ErrIncompatible)
	}

	if !validArchivePath(manifest.Entrypoint) || !strings.HasSuffix(manifest.Entrypoint, ".html") {
		return manifest, fmt.Errorf("%w: invalid HTML entrypoint", ErrInvalidArtifact)
	}

	seen := make(map[string]bool)

	for _, surface := range manifest.Surfaces {
		if seen[surface.ID] {
			return manifest, fmt.Errorf("%w: duplicate surface ID %s", ErrInvalidArtifact, surface.ID)
		}

		seen[surface.ID] = true
	}

	return manifest, nil
}

func effectiveSurfaces(manifest Manifest) []Surface {
	if len(manifest.Surfaces) != 0 {
		return manifest.Surfaces
	}

	return []Surface{
		{
			ID:   "default",
			Type: "panel",
		},
	}
}

func ensureCompatibleSurfaces(current Manifest, next Manifest) error {
	available := make(map[string]string)

	for _, surface := range effectiveSurfaces(next) {
		available[surface.ID] = surface.Type
	}

	for _, surface := range effectiveSurfaces(current) {
		if available[surface.ID] != surface.Type {
			return fmt.Errorf("%w: activation removes or changes surface %s", ErrIncompatible, surface.ID)
		}
	}

	return nil
}
