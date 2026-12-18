package config

import (
	"errors"
	"fmt"
	"net"
	"net/url"
	"os"
	"path/filepath"
	"strconv"
	"strings"
)

type Config struct {
	APIAddr     string
	AssetAddr   string
	AssetOrigin string
	ShellOrigin string
	DataDir     string
}

func env(key, fallback string) string {
	value := os.Getenv(key)

	if value == "" {
		return fallback
	}

	return value
}

func Load() Config {
	dataDir := os.Getenv("PAI_DATA_DIR")
	if dataDir == "" {
		dataDir = defaultDataDir()
	} else if absolute, err := filepath.Abs(dataDir); err == nil {
		dataDir = absolute
	}

	return Config{
		APIAddr:     env("PAI_API_ADDR", "127.0.0.1:8081"),
		AssetAddr:   env("PAI_ASSET_ADDR", "127.0.0.1:8082"),
		AssetOrigin: env("PAI_ASSET_ORIGIN", "http://127.0.0.1:8082"),
		ShellOrigin: env("PAI_SHELL_ORIGIN", "http://127.0.0.1:8080"),
		DataDir:     dataDir,
	}
}

func defaultDataDir() string {
	starts := make([]string, 0, 2)
	if executable, err := os.Executable(); err == nil {
		starts = append(starts, filepath.Dir(executable))
	}
	if workingDirectory, err := os.Getwd(); err == nil {
		starts = append(starts, workingDirectory)
	}

	for _, start := range starts {
		for directory := start; ; directory = filepath.Dir(directory) {
			if info, err := os.Stat(filepath.Join(directory, "pnpm-workspace.yaml")); err == nil && !info.IsDir() {
				return filepath.Join(directory, ".runtime")
			}
			parent := filepath.Dir(directory)
			if parent == directory {
				break
			}
		}
	}

	absolute, err := filepath.Abs(".runtime")
	if err != nil {
		return ".runtime"
	}
	return absolute
}

func (c Config) Validate() error {
	apiAddr, err := validateListener("API", c.APIAddr)
	if err != nil {
		return err
	}
	assetAddr, err := validateListener("asset", c.AssetAddr)
	if err != nil {
		return err
	}
	if apiAddr == assetAddr {
		return errors.New("API and asset listeners must be different")
	}

	origin, err := url.Parse(c.AssetOrigin)
	if err != nil || origin.Scheme != "http" || origin.Host == "" || origin.User != nil ||
		origin.Path != "" || origin.RawPath != "" || origin.RawQuery != "" || origin.ForceQuery ||
		origin.Fragment != "" || origin.Opaque != "" {
		return errors.New("asset origin must be an HTTP origin without credentials, path, query, or fragment")
	}
	originAddr, err := normalizeAddress(origin.Host)
	if err != nil || originAddr != assetAddr {
		return errors.New("asset origin must match the asset listener")
	}
	if strings.TrimSpace(c.DataDir) == "" || !filepath.IsAbs(c.DataDir) {
		return errors.New("data directory must be an absolute path")
	}
	return nil
}

func validateListener(name, address string) (string, error) {
	normalized, err := normalizeAddress(address)
	if err != nil {
		return "", fmt.Errorf("invalid %s listener: %w", name, err)
	}
	host, _, _ := net.SplitHostPort(normalized)
	ip := net.ParseIP(host)
	if ip == nil || !ip.IsLoopback() {
		return "", fmt.Errorf("%s listener must use a loopback IP address", name)
	}
	return normalized, nil
}

func normalizeAddress(address string) (string, error) {
	host, port, err := net.SplitHostPort(address)
	if err != nil || host == "" || port == "" {
		return "", errors.New("address must include an IP address and port")
	}
	ip := net.ParseIP(host)
	if ip == nil {
		return "", errors.New("listener host must be an IP address")
	}
	portNumber, err := strconv.Atoi(port)
	if err != nil || portNumber < 1 || portNumber > 65535 {
		return "", errors.New("listener port must be between 1 and 65535")
	}
	return net.JoinHostPort(ip.String(), port), nil
}

func (c Config) RegistryPath() string {
	return filepath.Join(
		c.DataDir,
		"registry.json",
	)
}

func (c Config) PluginsPath() string {
	return filepath.Join(
		c.DataDir,
		"plugins",
	)
}

func (c Config) ConfigurationPath() string {
	return filepath.Join(
		c.DataDir,
		"configuration",
	)
}
