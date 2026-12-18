package registry

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

const validManifest = `{"pluginId":"clock","version":"0.1.0","sdkVersion":"0.1.0","entrypoint":"index.html","permissions":[],"targetPlatform":"web"}`

func TestLoadValidRegistryAndPreserveManifest(t *testing.T) {
	filename := writeRegistry(t, `{"version":1,"plugins":[{"manifest":`+validManifest+`}]}`)
	loaded, err := Load(filename)
	if err != nil {
		t.Fatal(err)
	}
	if len(loaded.Plugins) != 1 {
		t.Fatalf("got %d plugins", len(loaded.Plugins))
	}

	var manifest map[string]any
	if err := json.Unmarshal(loaded.Plugins[0].Manifest, &manifest); err != nil {
		t.Fatal(err)
	}
	if manifest["sdkVersion"] != "0.1.0" || manifest["targetPlatform"] != "web" {
		t.Fatalf("full manifest not preserved: %#v", manifest)
	}
}

func TestLoadEmptyRegistry(t *testing.T) {
	loaded, err := Load(writeRegistry(t, `{"version":1,"plugins":[]}`))
	if err != nil {
		t.Fatal(err)
	}
	if loaded.Plugins == nil || len(loaded.Plugins) != 0 {
		t.Fatalf("unexpected plugins: %#v", loaded.Plugins)
	}
}

func TestLoadRejectsInvalidRegistry(t *testing.T) {
	tests := map[string]string{
		"malformed JSON":      `{`,
		"trailing JSON":       `{"version":1,"plugins":[]} {}`,
		"unsupported version": `{"version":2,"plugins":[]}`,
		"missing plugins":     `{"version":1}`,
		"duplicate IDs": `{"version":1,"plugins":[{"manifest":` + validManifest + `},{"manifest":` +
			strings.Replace(validManifest, `"version":"0.1.0"`, `"version":"0.2.0"`, 1) + `}]}`,
		"invalid plugin ID": registryWithManifest(strings.Replace(validManifest, `"clock"`, `"Clock!"`, 1)),
		"invalid version":   registryWithManifest(strings.Replace(validManifest, `"0.1.0"`, `"v1"`, 1)),
		"unsafe entrypoint": registryWithManifest(strings.Replace(validManifest, `"index.html"`, `"../index.html"`, 1)),
	}

	for name, contents := range tests {
		t.Run(name, func(t *testing.T) {
			if _, err := Load(writeRegistry(t, contents)); err == nil {
				t.Fatal("invalid registry accepted")
			}
		})
	}
}

func TestLoadMissingAndOversized(t *testing.T) {
	if _, err := Load(filepath.Join(t.TempDir(), "missing.json")); err == nil {
		t.Fatal("missing registry accepted")
	}

	filename := filepath.Join(t.TempDir(), "registry.json")
	if err := os.WriteFile(filename, []byte(strings.Repeat("x", MaxRegistryBytes+1)), 0o600); err != nil {
		t.Fatal(err)
	}
	if _, err := Load(filename); err == nil || !strings.Contains(err.Error(), "size limit") {
		t.Fatalf("oversized registry error = %v", err)
	}
}

func TestCatalogDerivesAssetURL(t *testing.T) {
	r := Registry{Version: 1, Plugins: []InstalledPlugin{{Manifest: json.RawMessage(validManifest)}}}
	catalog, err := r.Catalog("http://127.0.0.1:8082")
	if err != nil {
		t.Fatal(err)
	}
	if got, want := catalog[0].EntryURL, "http://127.0.0.1:8082/plugins/clock/0.1.0/index.html"; got != want {
		t.Fatalf("entry URL = %q, want %q", got, want)
	}
	if string(catalog[0].Manifest) != validManifest {
		t.Fatal("catalog changed the manifest")
	}
}

func registryWithManifest(manifest string) string {
	return `{"version":1,"plugins":[{"manifest":` + manifest + `}]}`
}

func writeRegistry(t *testing.T, contents string) string {
	t.Helper()
	filename := filepath.Join(t.TempDir(), "registry.json")
	if err := os.WriteFile(filename, []byte(contents), 0o600); err != nil {
		t.Fatal(err)
	}
	return filename
}
