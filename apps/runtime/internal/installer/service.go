package installer

import (
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"sync"
	"time"

	"personal-ai-platform/runtime/internal/config"
	"personal-ai-platform/runtime/internal/registry"
)

type Service struct {
	cfg config.Config

	validator ManifestValidator

	mu sync.Mutex
}

func NewService(
	cfg config.Config,
	validator ManifestValidator,
) *Service {
	return &Service{
		cfg:       cfg,
		validator: validator,
	}
}

func (s *Service) installationsPath() string {
	return filepath.Join(
		s.cfg.DataDir,
		"installations",
	)
}

func (s *Service) metadataPath(
	pluginID string,
	version string,
) string {
	return filepath.Join(
		s.installationsPath(),
		pluginID,
		version+".json",
	)
}

func (s *Service) artifactPath(
	pluginID string,
	version string,
) string {
	return filepath.Join(
		s.cfg.PluginsPath(),
		pluginID,
		version,
	)
}

func validateIdentity(
	pluginID string,
	version string,
) error {
	value, err := json.Marshal(
		registry.ManifestIdentity{
			PluginID:   pluginID,
			Version:    version,
			Entrypoint: "index.html",
		},
	)

	if err != nil {
		return err
	}

	if _, err := registry.Identity(value); err != nil {
		return fmt.Errorf(
			"%w: %v",
			ErrInvalidArtifact,
			err,
		)
	}

	return nil
}

func (s *Service) Install(
	data []byte,
	expectedDigest string,
) (Installation, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	var result Installation

	reader, artifact, err := inspectArchive(
		data,
		expectedDigest,
		s.validator,
	)

	if err != nil {
		return result, err
	}

	identity := artifact.Identity

	pluginRoot := filepath.Join(
		s.cfg.PluginsPath(),
		identity.PluginID,
	)

	if err := ensureDirectory(
		pluginRoot,
	); err != nil {
		return result, err
	}

	destination := s.artifactPath(
		identity.PluginID,
		identity.Version,
	)

	metadata := s.metadataPath(
		identity.PluginID,
		identity.Version,
	)

	for _, filename := range []string{
		destination,
		metadata,
	} {
		_, err := os.Lstat(filename)

		if err == nil {
			return result, ErrVersionExists
		}

		if !errors.Is(err, os.ErrNotExist) {
			return result, err
		}
	}

	staging, err := os.MkdirTemp(
		pluginRoot,
		".staging-*",
	)

	if err != nil {
		return result, err
	}

	defer os.RemoveAll(staging)

	if err := extractArchive(
		reader,
		staging,
	); err != nil {
		return result, err
	}

	result = Installation{
		Manifest: artifact.Manifest,

		SHA256: artifact.SHA256,

		InstalledAt: time.Now().
			UTC().
			Format(time.RFC3339Nano),
	}

	// Publish complete executable assets.
	if err := os.Rename(
		staging,
		destination,
	); err != nil {
		return Installation{}, err
	}

	// Publish private installation metadata.
	if err := writeInstallation(
		metadata,
		result,
	); err != nil {
		cleanupErr := os.RemoveAll(
			destination,
		)

		return Installation{}, errors.Join(
			err,
			cleanupErr,
		)
	}

	return result, nil
}

func (s *Service) loadInstalled(
	pluginID string,
	version string,
) (Installation, Manifest, error) {
	var installation Installation
	var manifest Manifest

	if err := validateIdentity(
		pluginID,
		version,
	); err != nil {
		return installation, manifest, err
	}

	installation, err := readInstallation(
		s.metadataPath(
			pluginID,
			version,
		),
	)

	if errors.Is(err, os.ErrNotExist) {
		return installation, manifest, ErrNotInstalled
	}

	if err != nil {
		return installation, manifest, err
	}

	manifest, err = ValidateManifest(
		s.validator,
		installation.Manifest,
	)

	if err != nil {
		return installation, manifest, err
	}

	if manifest.PluginID != pluginID ||
		manifest.Version != version {
		return installation, manifest, fmt.Errorf(
			"installation identity mismatch",
		)
	}

	directory := s.artifactPath(
		pluginID,
		version,
	)

	info, err := os.Lstat(directory)

	if err != nil {
		return installation, manifest, err
	}

	if !info.IsDir() ||
		info.Mode()&os.ModeSymlink != 0 {
		return installation, manifest, ErrInvalidArtifact
	}

	root, err := os.OpenRoot(directory)

	if err != nil {
		return installation, manifest, err
	}

	defer root.Close()

	entrypoint, err := root.Open(
		manifest.Entrypoint,
	)

	if err != nil {
		return installation, manifest, err
	}

	defer entrypoint.Close()

	entryInfo, err := entrypoint.Stat()

	if err != nil {
		return installation, manifest, err
	}

	if !entryInfo.Mode().IsRegular() {
		return installation, manifest, ErrInvalidArtifact
	}

	return installation, manifest, nil
}

func (s *Service) Activate(
	request ActivationRequest,
) (Installation, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	installation, next, err := s.loadInstalled(
		request.PluginID,
		request.Version,
	)

	if err != nil {
		return Installation{}, err
	}

	active, err := registry.Load(
		s.cfg.RegistryPath(),
	)

	if errors.Is(err, os.ErrNotExist) {
		active = registry.Registry{
			Version: 1,
			Plugins: []registry.InstalledPlugin{},
		}
		err = nil
	}

	if err != nil {
		return Installation{}, err
	}

	replacement := registry.InstalledPlugin{
		Manifest: installation.Manifest,
	}

	found := false

	for i, plugin := range active.Plugins {
		identity, err := registry.Identity(
			plugin.Manifest,
		)

		if err != nil {
			return Installation{}, err
		}

		if identity.PluginID != request.PluginID {
			continue
		}

		current, err := ValidateManifest(
			s.validator,
			plugin.Manifest,
		)

		if err != nil {
			return Installation{}, err
		}

		if err := ensureCompatibleSurfaces(
			current,
			next,
		); err != nil {
			return Installation{}, err
		}

		active.Plugins[i] = replacement

		found = true

		break
	}

	if !found {
		active.Plugins = append(
			active.Plugins,
			replacement,
		)
	}

	if err := registry.Save(
		s.cfg.RegistryPath(),
		active,
	); err != nil {
		return Installation{}, err
	}

	return installation, nil
}

func (s *Service) List() (CatalogState, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	result := CatalogState{
		Installed: []InstalledVersion{},

		Active: []json.RawMessage{},
	}

	active, err := registry.Load(
		s.cfg.RegistryPath(),
	)

	if errors.Is(err, os.ErrNotExist) {
		active = registry.Registry{
			Version: 1,
			Plugins: []registry.InstalledPlugin{},
		}
		err = nil
	}

	if err != nil {
		return result, err
	}

	activeVersions := make(map[string]string)

	for _, plugin := range active.Plugins {
		identity, err := registry.Identity(
			plugin.Manifest,
		)

		if err != nil {
			return result, err
		}

		activeVersions[identity.PluginID] =
			identity.Version

		result.Active = append(
			result.Active,
			plugin.Manifest,
		)
	}

	directories, err := os.ReadDir(
		s.installationsPath(),
	)

	if errors.Is(err, os.ErrNotExist) {
		return result, nil
	}

	if err != nil {
		return result, err
	}

	for _, directory := range directories {
		if !directory.IsDir() {
			continue
		}

		entries, err := os.ReadDir(
			filepath.Join(
				s.installationsPath(),
				directory.Name(),
			),
		)

		if err != nil {
			return result, err
		}

		for _, entry := range entries {
			name := entry.Name()

			if entry.IsDir() ||
				filepath.Ext(name) != ".json" ||
				name[0] == '.' {
				continue
			}

			version := name[:len(name)-5]

			installation, manifest, err :=
				s.loadInstalled(
					directory.Name(),
					version,
				)

			if err != nil {
				return result, err
			}

			result.Installed = append(
				result.Installed,
				InstalledVersion{
					Installation: installation,

					Active: activeVersions[manifest.PluginID] ==
						manifest.Version,
				},
			)
		}
	}

	return result, nil
}
