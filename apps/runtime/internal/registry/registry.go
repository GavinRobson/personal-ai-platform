package registry

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"os"
	"regexp"
	"strings"
)

const MaxRegistryBytes = 2 * 1024 * 1024

var pluginIDPattern = regexp.MustCompile(
	`^[a-z0-9]+(-[a-z0-9]+)*$`,
)

var versionPattern = regexp.MustCompile(
	`^[0-9]+\.[0-9]+\.[0-9]+$`,
)

func Identity(manifest json.RawMessage) (ManifestIdentity, error) {
	var identity ManifestIdentity

	if err := json.Unmarshal(manifest, &identity); err != nil {
		return identity, err
	}

	if len(identity.PluginID) > 64 || !pluginIDPattern.MatchString(identity.PluginID) {
		return identity, errors.New("invalid plugin ID")
	}

	if len(identity.Version) > 64 || !versionPattern.MatchString(identity.Version) {
		return identity, errors.New("invalid plugin version")
	}

	if !ValidAssetPath(identity.Entrypoint) {
		return identity, errors.New("invalid entrypoint")
	}

	return identity, nil
}

func ValidAssetPath(name string) bool {
	if name == "" ||
		name == "." ||
		strings.ContainsAny(name, "\\:%?#") ||
		!fs.ValidPath(name) {
		return false
	}

	for _, segment := range strings.Split(name, "/") {
		if strings.HasPrefix(segment, ".") {
			return false
		}
	}

	return true
}

func Load(filename string) (Registry, error) {
	var result Registry

	file, err := os.Open(filename)

	if err != nil {
		return result, err
	}

	defer file.Close()

	data, err := io.ReadAll(
		io.LimitReader(file, MaxRegistryBytes+1),
	)

	if err != nil {
		return result, err
	}

	if len(data) > MaxRegistryBytes {
		return result, errors.New("registry exceeds size limit")
	}

	decoder := json.NewDecoder(bytes.NewReader(data))

	decoder.DisallowUnknownFields()

	if err := decoder.Decode(&result); err != nil {
		return result, err
	}

	if err := decoder.Decode(new(any)); err != io.EOF {
		return result, errors.New("unexpected trailing registry data")
	}

	if result.Version != 1 {
		return result, errors.New("unsupported registry version")
	}

	if result.Plugins == nil {
		return result, errors.New("missing plugin list")
	}

	seen := make(map[string]bool)

	for _, plugin := range result.Plugins {
		identity, err := Identity(plugin.Manifest)

		if err != nil {
			return result, err
		}

		if seen[identity.PluginID] {
			return result, fmt.Errorf("duplicate plugin: %s", identity.PluginID)
		}

		seen[identity.PluginID] = true
	}

	return result, nil
}
