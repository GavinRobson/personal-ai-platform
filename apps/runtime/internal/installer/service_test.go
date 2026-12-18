package installer

import (
	"bytes"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"testing"
	"time"

	"personal-ai-platform/runtime/internal/config"
	"personal-ai-platform/runtime/internal/configuration"
	"personal-ai-platform/runtime/internal/registry"
)

func testService(t *testing.T) (*Service, config.Config) {
	t.Helper()
	validator, err := configuration.NewValidator()
	if err != nil {
		t.Fatal(err)
	}
	cfg := config.Config{DataDir: t.TempDir()}
	return NewService(cfg, validator), cfg
}

func installArtifact(t *testing.T, service *Service, manifest []byte, asset string) Installation {
	t.Helper()
	data := validArchive(t, manifest, asset)
	installation, err := service.Install(data, digest(data))
	if err != nil {
		t.Fatal(err)
	}
	return installation
}

func equalJSON(left, right []byte) bool {
	var compactLeft bytes.Buffer
	var compactRight bytes.Buffer
	if json.Compact(&compactLeft, left) != nil || json.Compact(&compactRight, right) != nil {
		return false
	}
	return bytes.Equal(compactLeft.Bytes(), compactRight.Bytes())
}

func surfaces(values ...string) func(map[string]any) {
	return func(manifest map[string]any) {
		result := make([]any, 0, len(values)/2)
		for i := 0; i < len(values); i += 2 {
			result = append(result, map[string]any{
				"id":   values[i],
				"name": values[i],
				"type": values[i+1],
			})
		}
		manifest["surfaces"] = result
	}
}

func TestServiceLifecycle(t *testing.T) {
	service, cfg := testService(t)
	v1Manifest := testManifest("clock", "1.0.0", surfaces("main", "panel"))
	v1Data := validArchive(t, v1Manifest, "version one")
	v1, err := service.Install(v1Data, digest(v1Data))
	if err != nil {
		t.Fatal(err)
	}

	if _, err := os.Stat(cfg.RegistryPath()); !errors.Is(err, os.ErrNotExist) {
		t.Fatalf("install activated the plugin: registry stat error = %v", err)
	}
	assetPath := filepath.Join(cfg.PluginsPath(), "clock", "1.0.0", "index.html")
	asset, err := os.ReadFile(assetPath)
	if err != nil || string(asset) != "version one" {
		t.Fatalf("installed asset = %q, error = %v", asset, err)
	}
	metadata, err := readInstallation(filepath.Join(cfg.DataDir, "installations", "clock", "1.0.0.json"))
	if err != nil {
		t.Fatal(err)
	}
	if metadata.SHA256 != digest(v1Data) || !equalJSON(metadata.Manifest, v1Manifest) {
		t.Fatal("installation metadata did not preserve digest and manifest")
	}
	if _, err := time.Parse(time.RFC3339Nano, v1.InstalledAt); err != nil {
		t.Fatalf("invalid installation timestamp %q: %v", v1.InstalledAt, err)
	}

	changed := validArchive(t, v1Manifest, "must not overwrite")
	if _, err := service.Install(changed, digest(changed)); !errors.Is(err, ErrVersionExists) {
		t.Fatalf("duplicate install error = %v, want ErrVersionExists", err)
	}
	asset, err = os.ReadFile(assetPath)
	if err != nil || string(asset) != "version one" {
		t.Fatalf("duplicate install overwrote asset: %q, %v", asset, err)
	}

	if _, err := service.Activate(ActivationRequest{PluginID: "missing", Version: "1.0.0"}); !errors.Is(err, ErrNotInstalled) {
		t.Fatalf("unknown activation error = %v, want ErrNotInstalled", err)
	}
	if _, err := service.Activate(ActivationRequest{PluginID: "clock", Version: "1.0.0"}); err != nil {
		t.Fatal(err)
	}
	state, err := service.List()
	if err != nil {
		t.Fatal(err)
	}
	if len(state.Active) != 1 || len(state.Installed) != 1 || !state.Installed[0].Active {
		t.Fatalf("unexpected state after activation: %#v", state)
	}

	v2Manifest := testManifest("clock", "2.0.0", surfaces("main", "panel", "details", "page"))
	installArtifact(t, service, v2Manifest, "version two")
	if _, err := service.Activate(ActivationRequest{PluginID: "clock", Version: "2.0.0"}); err != nil {
		t.Fatalf("compatible activation failed: %v", err)
	}

	otherManifest := testManifest("notes", "1.0.0")
	installArtifact(t, service, otherManifest, "notes")
	if _, err := service.Activate(ActivationRequest{PluginID: "notes", Version: "1.0.0"}); err != nil {
		t.Fatal(err)
	}
	beforeFailure, err := os.ReadFile(cfg.RegistryPath())
	if err != nil {
		t.Fatal(err)
	}

	v3Manifest := testManifest("clock", "3.0.0", surfaces("main", "page", "details", "page"))
	installArtifact(t, service, v3Manifest, "incompatible")
	if _, err := service.Activate(ActivationRequest{PluginID: "clock", Version: "3.0.0"}); !errors.Is(err, ErrIncompatible) {
		t.Fatalf("incompatible activation error = %v, want ErrIncompatible", err)
	}
	afterFailure, err := os.ReadFile(cfg.RegistryPath())
	if err != nil {
		t.Fatal(err)
	}
	if !bytes.Equal(beforeFailure, afterFailure) {
		t.Fatal("failed activation changed the registry")
	}

	active, err := registry.Load(cfg.RegistryPath())
	if err != nil {
		t.Fatal(err)
	}
	versions := make(map[string]string)
	for _, plugin := range active.Plugins {
		identity, err := registry.Identity(plugin.Manifest)
		if err != nil {
			t.Fatal(err)
		}
		versions[identity.PluginID] = identity.Version
	}
	if versions["clock"] != "2.0.0" || versions["notes"] != "1.0.0" {
		t.Fatalf("activation did not preserve unrelated/current plugins: %#v", versions)
	}
}

func TestInstallRollsBackAssetsWhenMetadataPublicationFails(t *testing.T) {
	service, cfg := testService(t)
	installations := filepath.Join(cfg.DataDir, "installations")
	if err := os.MkdirAll(installations, 0o700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(installations, "clock"), []byte("blocks metadata directory"), 0o600); err != nil {
		t.Fatal(err)
	}

	manifest := testManifest("clock", "1.0.0")
	data := validArchive(t, manifest, "asset")
	if _, err := service.Install(data, digest(data)); err == nil {
		t.Fatal("install unexpectedly succeeded")
	}
	if _, err := os.Stat(filepath.Join(cfg.PluginsPath(), "clock", "1.0.0")); !errors.Is(err, os.ErrNotExist) {
		t.Fatalf("published assets were not rolled back: %v", err)
	}
	entries, err := os.ReadDir(filepath.Join(cfg.PluginsPath(), "clock"))
	if err != nil {
		t.Fatal(err)
	}
	if len(entries) != 0 {
		t.Fatalf("staging files remain after rollback: %#v", entries)
	}
}

func TestListPreservesManifestMetadata(t *testing.T) {
	service, _ := testService(t)
	manifest := testManifest("clock", "1.0.0", surfaces("main", "panel"))
	installArtifact(t, service, manifest, "asset")
	state, err := service.List()
	if err != nil {
		t.Fatal(err)
	}
	if len(state.Installed) != 1 || !equalJSON(state.Installed[0].Manifest, manifest) {
		t.Fatalf("listed metadata was not preserved: %#v", state.Installed)
	}
	if state.Installed[0].Active || len(state.Active) != 0 {
		t.Fatal("install alone marked plugin active")
	}
}
