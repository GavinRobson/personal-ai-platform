package admin

import (
	"archive/zip"
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"personal-ai-platform/runtime/internal/config"
	"personal-ai-platform/runtime/internal/configuration"
	"personal-ai-platform/runtime/internal/installer"
	"personal-ai-platform/runtime/internal/server"
)

const validManifest = `{"pluginId":"clock","version":"0.1.0","sdkVersion":"0.1.0","entrypoint":"index.html","permissions":[],"targetPlatform":"web"}`

func TestListRoute(t *testing.T) {
	handler, _ := newTestHandler(t)
	response := serve(handler, http.MethodGet, "/plugins", nil, "")

	if response.Code != http.StatusOK {
		t.Fatalf("status %d, want %d: %s", response.Code, http.StatusOK, response.Body.String())
	}

	var result installer.CatalogState
	if err := json.Unmarshal(response.Body.Bytes(), &result); err != nil {
		t.Fatal(err)
	}
	if len(result.Installed) != 0 || len(result.Active) != 0 {
		t.Fatalf("unexpected catalog: %#v", result)
	}
	assertAdminHeaders(t, response)
}

func TestInstallValidArtifact(t *testing.T) {
	handler, cfg := newTestHandler(t)
	artifact := validArtifact(t)
	digest := sha256.Sum256(artifact)

	response := serve(
		handler,
		http.MethodPost,
		"/plugins/install",
		bytes.NewReader(artifact),
		hex.EncodeToString(digest[:]),
	)
	if response.Code != http.StatusCreated {
		t.Fatalf("status %d, want %d: %s", response.Code, http.StatusCreated, response.Body.String())
	}

	var installation installer.Installation
	if err := json.Unmarshal(response.Body.Bytes(), &installation); err != nil {
		t.Fatal(err)
	}
	if installation.SHA256 != hex.EncodeToString(digest[:]) {
		t.Fatalf("digest %q, want %x", installation.SHA256, digest)
	}
	if _, err := os.Stat(filepath.Join(cfg.PluginsPath(), "clock", "0.1.0", "index.html")); err != nil {
		t.Fatalf("installed entrypoint: %v", err)
	}
	assertAdminHeaders(t, response)
}

func TestInstallRejectsInvalidDigest(t *testing.T) {
	handler, _ := newTestHandler(t)
	response := serve(
		handler,
		http.MethodPost,
		"/plugins/install",
		bytes.NewReader(validArtifact(t)),
		strings.Repeat("0", 64),
	)

	if response.Code != http.StatusBadRequest {
		t.Fatalf("status %d, want %d: %s", response.Code, http.StatusBadRequest, response.Body.String())
	}
	if !strings.Contains(response.Body.String(), "SHA-256 mismatch") {
		t.Fatalf("unexpected response: %s", response.Body.String())
	}
}

func TestActivateRejectsInvalidRequest(t *testing.T) {
	handler, _ := newTestHandler(t)
	request := httptest.NewRequest(http.MethodPost, "/plugins/activate", strings.NewReader(`{"pluginId":"clock","unknown":true}`))
	request.Header.Set("Content-Type", "application/json")
	response := httptest.NewRecorder()
	handler.ServeHTTP(response, request)

	if response.Code != http.StatusBadRequest {
		t.Fatalf("status %d, want %d: %s", response.Code, http.StatusBadRequest, response.Body.String())
	}
	if !strings.Contains(response.Body.String(), "invalid activation request") {
		t.Fatalf("unexpected response: %s", response.Body.String())
	}
}

func TestInstallRejectsOversizedRequest(t *testing.T) {
	handler, _ := newTestHandler(t)
	body := bytes.NewReader(make([]byte, installer.MaxArchiveBytes+1))
	response := serve(
		handler,
		http.MethodPost,
		"/plugins/install",
		body,
		strings.Repeat("0", 64),
	)

	if response.Code != http.StatusBadRequest {
		t.Fatalf("status %d, want %d: %s", response.Code, http.StatusBadRequest, response.Body.String())
	}
	if !strings.Contains(response.Body.String(), "invalid or oversized artifact") {
		t.Fatalf("unexpected response: %s", response.Body.String())
	}
}

func TestOrdinaryAPIHasNoAdminRoutes(t *testing.T) {
	validator := newTestValidator(t)
	cfg := testConfig(t)
	configurationService := configuration.NewService(
		filepath.Join(cfg.DataDir, "configuration"),
		validator,
		nil,
	)
	handler := server.NewAPI(cfg, configurationService)
	request := httptest.NewRequest(http.MethodGet, "/plugins", nil)
	request.Host = cfg.APIAddr
	response := httptest.NewRecorder()
	handler.ServeHTTP(response, request)

	if response.Code != http.StatusNotFound {
		t.Fatalf("ordinary API exposed admin route with status %d", response.Code)
	}
}

func newTestHandler(t *testing.T) (http.Handler, config.Config) {
	t.Helper()
	cfg := testConfig(t)
	service := installer.NewService(cfg, newTestValidator(t))
	return NewHandler(service), cfg
}

func newTestValidator(t *testing.T) *configuration.Validator {
	t.Helper()
	validator, err := configuration.NewValidator()
	if err != nil {
		t.Fatalf("initialize validator: %v", err)
	}
	return validator
}

func testConfig(t *testing.T) config.Config {
	t.Helper()
	return config.Config{
		APIAddr:     "127.0.0.1:8081",
		AssetAddr:   "127.0.0.1:8082",
		AssetOrigin: "http://127.0.0.1:8082",
		ShellOrigin: "http://127.0.0.1:8080",
		DataDir:     t.TempDir(),
	}
}

func validArtifact(t *testing.T) []byte {
	t.Helper()
	var artifact bytes.Buffer
	writer := zip.NewWriter(&artifact)
	files := map[string]string{
		"manifest.json":   validManifest,
		"dist/index.html": "<!doctype html><title>Clock</title>",
	}
	for name, contents := range files {
		file, err := writer.Create(name)
		if err != nil {
			t.Fatal(err)
		}
		if _, err := file.Write([]byte(contents)); err != nil {
			t.Fatal(err)
		}
	}
	if err := writer.Close(); err != nil {
		t.Fatal(err)
	}
	return artifact.Bytes()
}

func serve(handler http.Handler, method, target string, body *bytes.Reader, digest string) *httptest.ResponseRecorder {
	var request *http.Request
	if body == nil {
		request = httptest.NewRequest(method, target, nil)
	} else {
		request = httptest.NewRequest(method, target, body)
	}
	if method == http.MethodPost {
		request.Header.Set("Content-Type", "application/octet-stream")
	}
	if digest != "" {
		request.Header.Set("X-PAI-SHA256", digest)
	}
	response := httptest.NewRecorder()
	handler.ServeHTTP(response, request)
	return response
}

func assertAdminHeaders(t *testing.T, response *httptest.ResponseRecorder) {
	t.Helper()
	if got := response.Header().Get("Content-Type"); got != "application/json" {
		t.Fatalf("content type %q", got)
	}
	if got := response.Header().Get("Cache-Control"); got != "no-store" {
		t.Fatalf("cache control %q", got)
	}
	if got := response.Header().Get("X-Content-Type-Options"); got != "nosniff" {
		t.Fatalf("content type options %q", got)
	}
}
