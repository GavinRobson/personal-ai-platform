package server

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"

	"personal-ai-platform/runtime/internal/config"
	"personal-ai-platform/runtime/internal/configuration"
)

const testManifest = `{"pluginId":"clock","version":"0.1.0","sdkVersion":"0.1.0","entrypoint":"index.html","permissions":[],"targetPlatform":"web"}`

func TestAPI(t *testing.T) {
	cfg := testConfig(t)
	writeTestRegistry(t, cfg, testManifest)
	handler := NewAPI(cfg, newTestConfigurationService(t))

	t.Run("health", func(t *testing.T) {
		response := request(t, handler, http.MethodGet, "/api/v1/health", cfg.APIAddr)
		if response.Code != http.StatusOK || !strings.Contains(response.Body.String(), `"status":"ok"`) {
			t.Fatalf("status %d: %s", response.Code, response.Body.String())
		}
		assertJSONHeaders(t, response)
	})

	t.Run("catalog", func(t *testing.T) {
		response := request(t, handler, http.MethodGet, "/api/v1/plugins", cfg.APIAddr)
		if response.Code != http.StatusOK {
			t.Fatalf("status %d: %s", response.Code, response.Body.String())
		}
		var catalog []map[string]any
		if err := json.Unmarshal(response.Body.Bytes(), &catalog); err != nil || len(catalog) != 1 {
			t.Fatalf("invalid catalog: %v, %#v", err, catalog)
		}
		if catalog[0]["entryUrl"] != "http://127.0.0.1:8082/plugins/clock/0.1.0/index.html" {
			t.Fatalf("unexpected catalog: %#v", catalog)
		}
		assertJSONHeaders(t, response)
		if response.Header().Get("Access-Control-Allow-Origin") != "" {
			t.Fatal("API has wildcard CORS")
		}
	})

	t.Run("Vite proxy host", func(t *testing.T) {
		response := request(t, handler, http.MethodGet, "/api/v1/plugins", "127.0.0.1:8080")
		if response.Code != http.StatusOK {
			t.Fatalf("status %d", response.Code)
		}
	})

	t.Run("invalid host", func(t *testing.T) {
		response := request(t, handler, http.MethodGet, "/api/v1/health", "attacker.example")
		if response.Code != http.StatusBadRequest {
			t.Fatalf("status %d", response.Code)
		}
	})

	t.Run("unsupported method", func(t *testing.T) {
		response := request(t, handler, http.MethodPost, "/api/v1/plugins", cfg.APIAddr)
		if response.Code != http.StatusMethodNotAllowed {
			t.Fatalf("status %d", response.Code)
		}
	})

	t.Run("invalid registry", func(t *testing.T) {
		if err := os.WriteFile(cfg.RegistryPath(), []byte("{"), 0o600); err != nil {
			t.Fatal(err)
		}
		response := request(t, handler, http.MethodGet, "/api/v1/plugins", cfg.APIAddr)
		if response.Code < 400 {
			t.Fatalf("status %d", response.Code)
		}
	})
}

func newTestConfigurationService(
	t *testing.T,
) *configuration.Service {
	t.Helper()

	validator, err := configuration.NewValidator()

	if err != nil {
		t.Fatalf(
			"failed to initialize validator: %v",
			err,
		)
	}

	return configuration.NewService(
		filepath.Join(t.TempDir(), "configuration"),
		validator,
		nil,
	)
}

func TestAssets(t *testing.T) {
	cfg := testConfig(t)
	writeTestRegistry(t, cfg, testManifest)
	root := filepath.Join(cfg.PluginsPath(), "clock", "0.1.0")
	if err := os.MkdirAll(filepath.Join(root, "assets"), 0o755); err != nil {
		t.Fatal(err)
	}
	files := map[string]string{
		"index.html":         `<script type="module" src="./assets/app.js"></script>`,
		"assets/app.js":      `console.log("ok")`,
		"assets/styles.css":  `body { color: black; }`,
		"assets/.hidden.css": `secret`,
	}
	for name, contents := range files {
		if err := os.WriteFile(filepath.Join(root, name), []byte(contents), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	unregisteredRoot := filepath.Join(cfg.PluginsPath(), "clock", "0.2.0")
	if err := os.MkdirAll(unregisteredRoot, 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(unregisteredRoot, "index.html"), []byte("unregistered"), 0o644); err != nil {
		t.Fatal(err)
	}
	handler := NewAssets(cfg)

	tests := []struct {
		name        string
		method      string
		path        string
		status      int
		contentType string
	}{
		{"HTML", http.MethodGet, "/plugins/clock/0.1.0/index.html", http.StatusOK, "text/html"},
		{"JavaScript", http.MethodGet, "/plugins/clock/0.1.0/assets/app.js", http.StatusOK, "javascript"},
		{"CSS", http.MethodGet, "/plugins/clock/0.1.0/assets/styles.css", http.StatusOK, "text/css"},
		{"HEAD", http.MethodHead, "/plugins/clock/0.1.0/index.html", http.StatusOK, "text/html"},
		{"unsupported method", http.MethodPost, "/plugins/clock/0.1.0/index.html", http.StatusMethodNotAllowed, ""},
		{"missing file", http.MethodGet, "/plugins/clock/0.1.0/missing.js", http.StatusNotFound, ""},
		{"missing version", http.MethodGet, "/plugins/clock/0.3.0/index.html", http.StatusNotFound, ""},
		{"unregistered version", http.MethodGet, "/plugins/clock/0.2.0/index.html", http.StatusNotFound, ""},
		{"unregistered plugin", http.MethodGet, "/plugins/other/0.1.0/index.html", http.StatusNotFound, ""},
		{"directory", http.MethodGet, "/plugins/clock/0.1.0/assets", http.StatusNotFound, ""},
		{"hidden file", http.MethodGet, "/plugins/clock/0.1.0/assets/.hidden.css", http.StatusNotFound, ""},
		{"API unavailable", http.MethodGet, "/api/v1/plugins", http.StatusNotFound, ""},
		{"registry unavailable", http.MethodGet, "/registry.json", http.StatusNotFound, ""},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			response := request(t, handler, test.method, test.path, cfg.AssetAddr)
			if response.Code != test.status {
				t.Fatalf("status %d, want %d: %s", response.Code, test.status, response.Body.String())
			}
			if test.contentType != "" && !strings.Contains(response.Header().Get("Content-Type"), test.contentType) {
				t.Fatalf("content type %q", response.Header().Get("Content-Type"))
			}
			if test.status == http.StatusOK {
				if response.Header().Get("Access-Control-Allow-Origin") != "*" {
					t.Fatal("missing asset CORS")
				}
				if !strings.Contains(response.Header().Get("Content-Security-Policy"), "default-src 'none'") {
					t.Fatal("missing restrictive CSP")
				}
				if response.Header().Get("X-Content-Type-Options") != "nosniff" {
					t.Fatal("missing nosniff")
				}
			}
			if test.method == http.MethodHead && response.Body.Len() != 0 {
				t.Fatal("HEAD returned a body")
			}
		})
	}

	t.Run("traversal", func(t *testing.T) {
		for _, path := range []string{
			"/plugins/clock/0.1.0/../index.html",
			"/plugins/clock/0.1.0/%2e%2e/%2e%2e/registry.json",
			"/plugins/clock/0.1.0/%252e%252e/registry.json",
		} {
			response := request(t, handler, http.MethodGet, path, cfg.AssetAddr)
			if response.Code == http.StatusOK || strings.Contains(response.Body.String(), `"plugins"`) {
				t.Fatalf("traversal served data for %q", path)
			}
		}
	})

	t.Run("symlink", func(t *testing.T) {
		if runtime.GOOS == "windows" {
			t.Skip("symlink creation requires additional privileges")
		}
		outside := filepath.Join(t.TempDir(), "outside.js")
		if err := os.WriteFile(outside, []byte("outside secret"), 0o600); err != nil {
			t.Fatal(err)
		}
		if err := os.Symlink(outside, filepath.Join(root, "assets", "link.js")); err != nil {
			t.Fatal(err)
		}
		response := request(t, handler, http.MethodGet, "/plugins/clock/0.1.0/assets/link.js", cfg.AssetAddr)
		if response.Code != http.StatusNotFound || strings.Contains(response.Body.String(), "outside secret") {
			t.Fatalf("symlink response %d: %s", response.Code, response.Body.String())
		}
	})
}

func testConfig(t *testing.T) config.Config {
	t.Helper()
	return config.Config{
		APIAddr:     "127.0.0.1:8081",
		AssetAddr:   "127.0.0.1:8082",
		AssetOrigin: "http://127.0.0.1:8082",
		DataDir:     t.TempDir(),
	}
}

func writeTestRegistry(t *testing.T, cfg config.Config, manifests ...string) {
	t.Helper()
	if err := os.MkdirAll(cfg.PluginsPath(), 0o755); err != nil {
		t.Fatal(err)
	}
	entries := make([]string, len(manifests))
	for i, manifest := range manifests {
		entries[i] = `{"manifest":` + manifest + `}`
	}
	contents := `{"version":1,"plugins":[` + strings.Join(entries, ",") + `]}`
	if err := os.WriteFile(cfg.RegistryPath(), []byte(contents), 0o600); err != nil {
		t.Fatal(err)
	}
}

func request(t *testing.T, handler http.Handler, method, target, host string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(method, target, nil)
	req.Host = host
	response := httptest.NewRecorder()
	handler.ServeHTTP(response, req)
	return response
}

func assertJSONHeaders(t *testing.T, response *httptest.ResponseRecorder) {
	t.Helper()
	if response.Header().Get("Content-Type") != "application/json" {
		t.Fatalf("content type %q", response.Header().Get("Content-Type"))
	}
	if response.Header().Get("X-Content-Type-Options") != "nosniff" {
		t.Fatal("missing nosniff")
	}
	if _, err := io.ReadAll(response.Result().Body); err != nil {
		t.Fatal(err)
	}
}
