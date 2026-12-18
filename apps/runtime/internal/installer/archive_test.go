package installer

import (
	"archive/zip"
	"bytes"
	"crypto/sha256"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"strings"
	"testing"

	"personal-ai-platform/runtime/internal/configuration"
)

type allowManifestValidator struct{}

func (allowManifestValidator) ValidateManifest(json.RawMessage) error { return nil }

type zipEntry struct {
	name string
	body string
	mode fs.FileMode
}

func testManifest(pluginID, version string, options ...func(map[string]any)) []byte {
	manifest := map[string]any{
		"pluginId":       pluginID,
		"version":        version,
		"sdkVersion":     SupportedSDKVersion,
		"entrypoint":     "index.html",
		"permissions":    []any{},
		"targetPlatform": "web",
	}
	for _, option := range options {
		option(manifest)
	}
	data, err := json.Marshal(manifest)
	if err != nil {
		panic(err)
	}
	return data
}

func testArchive(t *testing.T, entries ...zipEntry) []byte {
	t.Helper()
	var output bytes.Buffer
	writer := zip.NewWriter(&output)
	for _, entry := range entries {
		header := &zip.FileHeader{Name: entry.name, Method: zip.Store}
		if entry.mode != 0 {
			header.SetMode(entry.mode)
		}
		file, err := writer.CreateHeader(header)
		if err != nil {
			t.Fatal(err)
		}
		if _, err := file.Write([]byte(entry.body)); err != nil {
			t.Fatal(err)
		}
	}
	if err := writer.Close(); err != nil {
		t.Fatal(err)
	}
	return output.Bytes()
}

func validArchive(t *testing.T, manifest []byte, asset string) []byte {
	t.Helper()
	return testArchive(t,
		zipEntry{name: "manifest.json", body: string(manifest)},
		zipEntry{name: "dist/index.html", body: asset},
	)
}

func digest(data []byte) string {
	sum := sha256.Sum256(data)
	return hex.EncodeToString(sum[:])
}

func inspectTestArchive(data []byte, validator ManifestValidator) error {
	_, _, err := inspectArchive(data, digest(data), validator)
	return err
}

func TestInspectArchiveAcceptsValidArtifactWithGeneratedSchema(t *testing.T) {
	validator, err := configuration.NewValidator()
	if err != nil {
		t.Fatal(err)
	}
	manifest := testManifest("clock", "1.0.0")
	data := validArchive(t, manifest, "<html>clock</html>")

	reader, artifact, err := inspectArchive(data, digest(data), validator)
	if err != nil {
		t.Fatal(err)
	}
	if artifact.Identity.PluginID != "clock" || artifact.Identity.Version != "1.0.0" {
		t.Fatalf("unexpected identity: %#v", artifact.Identity)
	}
	if artifact.SHA256 != digest(data) || !bytes.Equal(artifact.Manifest, manifest) {
		t.Fatal("artifact digest or manifest was not preserved")
	}
	if len(reader.File) != 2 {
		t.Fatalf("archive has %d entries, want 2", len(reader.File))
	}
}

func TestInspectArchiveRejectsDigestAndInvalidZIP(t *testing.T) {
	data := validArchive(t, testManifest("clock", "1.0.0"), "ok")
	tests := []struct {
		name     string
		data     []byte
		expected string
	}{
		{name: "invalid digest", data: data, expected: "not-a-digest"},
		{name: "digest mismatch", data: data, expected: strings.Repeat("0", 64)},
		{name: "invalid ZIP", data: []byte("not a zip"), expected: digest([]byte("not a zip"))},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			if _, _, err := inspectArchive(test.data, test.expected, allowManifestValidator{}); !errors.Is(err, ErrInvalidArtifact) {
				t.Fatalf("error = %v, want ErrInvalidArtifact", err)
			}
		})
	}
}

func TestInspectArchiveRejectsManifestAndEntrypointProblems(t *testing.T) {
	validator, err := configuration.NewValidator()
	if err != nil {
		t.Fatal(err)
	}
	tests := []struct {
		name      string
		data      []byte
		validator ManifestValidator
	}{
		{
			name:      "missing manifest",
			data:      testArchive(t, zipEntry{name: "dist/index.html", body: "ok"}),
			validator: validator,
		},
		{
			name:      "manifest fails generated schema",
			data:      validArchive(t, []byte(`{"pluginId":"Clock"}`), "ok"),
			validator: validator,
		},
		{
			name:      "malformed manifest",
			data:      validArchive(t, []byte(`{`), "ok"),
			validator: allowManifestValidator{},
		},
		{
			name: "missing entrypoint",
			data: testArchive(t,
				zipEntry{name: "manifest.json", body: string(testManifest("clock", "1.0.0"))},
				zipEntry{name: "dist/app.js", body: "ok"},
			),
			validator: allowManifestValidator{},
		},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			if err := inspectTestArchive(test.data, test.validator); !errors.Is(err, ErrInvalidArtifact) {
				t.Fatalf("error = %v, want ErrInvalidArtifact", err)
			}
		})
	}
}

func TestValidateManifestRejectsUnsupportedAndDuplicateFeatures(t *testing.T) {
	tests := []struct {
		name string
		raw  []byte
		want error
	}{
		{
			name: "unsupported SDK",
			raw: testManifest("clock", "1.0.0", func(value map[string]any) {
				value["sdkVersion"] = "2.0.0"
			}),
			want: ErrIncompatible,
		},
		{
			name: "unsupported permissions",
			raw: testManifest("clock", "1.0.0", func(value map[string]any) {
				value["permissions"] = []any{"network"}
			}),
			want: ErrIncompatible,
		},
		{
			name: "duplicate surfaces",
			raw: testManifest("clock", "1.0.0", func(value map[string]any) {
				value["surfaces"] = []any{
					map[string]any{"id": "main", "type": "panel"},
					map[string]any{"id": "main", "type": "page"},
				}
			}),
			want: ErrInvalidArtifact,
		},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			if _, err := ValidateManifest(allowManifestValidator{}, test.raw); !errors.Is(err, test.want) {
				t.Fatalf("error = %v, want %v", err, test.want)
			}
		})
	}
}

func TestInspectArchiveRejectsUnsafeAndCollidingEntries(t *testing.T) {
	manifest := zipEntry{name: "manifest.json", body: string(testManifest("clock", "1.0.0"))}
	tests := []struct {
		name    string
		entries []zipEntry
	}{
		{name: "traversal", entries: []zipEntry{manifest, {name: "dist/../escape.html", body: "bad"}}},
		{name: "absolute", entries: []zipEntry{manifest, {name: "/dist/index.html", body: "bad"}}},
		{name: "symlink", entries: []zipEntry{manifest, {name: "dist/index.html", body: "target", mode: fs.ModeSymlink | 0o777}}},
		{name: "duplicate", entries: []zipEntry{manifest, {name: "dist/index.html"}, {name: "dist/index.html"}}},
		{name: "case collision", entries: []zipEntry{manifest, {name: "dist/index.html"}, {name: "DIST/INDEX.HTML"}}},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			data := testArchive(t, test.entries...)
			if err := inspectTestArchive(data, allowManifestValidator{}); !errors.Is(err, ErrInvalidArtifact) {
				t.Fatalf("error = %v, want ErrInvalidArtifact", err)
			}
		})
	}
}

func TestInspectArchiveRejectsOversizedDeclaredFileWithoutAllocatingIt(t *testing.T) {
	data := validArchive(t, testManifest("clock", "1.0.0"), "small")
	data = setCentralDirectorySize(t, data, "dist/index.html", uint32(MaxFileBytes+1))
	if err := inspectTestArchive(data, allowManifestValidator{}); !errors.Is(err, ErrInvalidArtifact) {
		t.Fatalf("error = %v, want ErrInvalidArtifact", err)
	}
}

func setCentralDirectorySize(t *testing.T, archive []byte, name string, size uint32) []byte {
	t.Helper()
	result := bytes.Clone(archive)
	for offset := 0; offset+46 <= len(result); offset++ {
		if binary.LittleEndian.Uint32(result[offset:]) != 0x02014b50 {
			continue
		}
		nameLength := int(binary.LittleEndian.Uint16(result[offset+28:]))
		if offset+46+nameLength <= len(result) && string(result[offset+46:offset+46+nameLength]) == name {
			binary.LittleEndian.PutUint32(result[offset+24:], size)
			return result
		}
	}
	t.Fatalf("central directory entry %q not found", name)
	return nil
}

func TestInspectArchiveRejectsExcessiveFileCount(t *testing.T) {
	entries := make([]zipEntry, 0, MaxFiles+1)
	entries = append(entries,
		zipEntry{name: "manifest.json", body: string(testManifest("clock", "1.0.0"))},
		zipEntry{name: "dist/index.html"},
	)
	for i := 0; len(entries) <= MaxFiles; i++ {
		entries = append(entries, zipEntry{name: fmt.Sprintf("dist/file-%04d.js", i)})
	}
	data := testArchive(t, entries...)
	if err := inspectTestArchive(data, allowManifestValidator{}); !errors.Is(err, ErrInvalidArtifact) {
		t.Fatalf("error = %v, want ErrInvalidArtifact", err)
	}
}
