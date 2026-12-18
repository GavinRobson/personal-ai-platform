package config

import (
	"path/filepath"
	"testing"
)

func TestValidate(t *testing.T) {
	valid := Config{
		APIAddr:     "127.0.0.1:8081",
		AssetAddr:   "127.0.0.1:8082",
		AssetOrigin: "http://127.0.0.1:8082",
		DataDir:     t.TempDir(),
	}
	if err := valid.Validate(); err != nil {
		t.Fatalf("valid config rejected: %v", err)
	}

	tests := map[string]Config{
		"network API listener":     withConfig(valid, func(c *Config) { c.APIAddr = "0.0.0.0:8081" }),
		"network asset listener":   withConfig(valid, func(c *Config) { c.AssetAddr = "192.168.1.2:8082" }),
		"same listeners":           withConfig(valid, func(c *Config) { c.AssetAddr = c.APIAddr; c.AssetOrigin = "http://127.0.0.1:8081" }),
		"HTTPS origin":             withConfig(valid, func(c *Config) { c.AssetOrigin = "https://127.0.0.1:8082" }),
		"origin path":              withConfig(valid, func(c *Config) { c.AssetOrigin += "/plugins" }),
		"empty origin query":       withConfig(valid, func(c *Config) { c.AssetOrigin += "?" }),
		"origin credentials":       withConfig(valid, func(c *Config) { c.AssetOrigin = "http://user@127.0.0.1:8082" }),
		"origin listener mismatch": withConfig(valid, func(c *Config) { c.AssetOrigin = "http://127.0.0.1:9090" }),
		"invalid listener port":    withConfig(valid, func(c *Config) { c.APIAddr = "127.0.0.1:70000" }),
		"relative data directory":  withConfig(valid, func(c *Config) { c.DataDir = filepath.Join(".", "runtime") }),
	}

	for name, cfg := range tests {
		t.Run(name, func(t *testing.T) {
			if err := cfg.Validate(); err == nil {
				t.Fatal("invalid config accepted")
			}
		})
	}
}

func withConfig(cfg Config, update func(*Config)) Config {
	update(&cfg)
	return cfg
}
