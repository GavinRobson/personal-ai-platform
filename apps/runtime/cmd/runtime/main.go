package main

import (
	"context"
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"personal-ai-platform/runtime/internal/admin"
	"personal-ai-platform/runtime/internal/config"
	"personal-ai-platform/runtime/internal/configuration"
	"personal-ai-platform/runtime/internal/installer"
	"personal-ai-platform/runtime/internal/registry"
	"personal-ai-platform/runtime/internal/server"
)

func main() {
	cfg := config.Load()
	if err := cfg.Validate(); err != nil {
		log.Fatalf("Invalid runtime configuration: %v", err)
	}

	if err := os.MkdirAll(cfg.PluginsPath(), 0755); err != nil {
		log.Fatal(err)
	}

	validator, err := configuration.NewValidator()

	if err != nil {
		log.Fatalf("Initialize configuration validator: %v", err)
	}

	validateCapabilities := func(value json.RawMessage) error {
		installed, err := registry.Load(cfg.RegistryPath())

		if err != nil {
			return err
		}

		manifests := make([]json.RawMessage, 0, len(installed.Plugins))

		for _, plugin := range installed.Plugins {
			manifests = append(manifests, plugin.Manifest)
		}

		return configuration.ValidateInstalledSurfaces(value, manifests)
	}

	configurationService := configuration.NewService(cfg.ConfigurationPath(), validator, validateCapabilities)

	installationService := installer.NewService(cfg, validator)

	adminListener, err := admin.Listen(cfg.DataDir)

	if err != nil {
		log.Fatalf("Initialize administrative listener: %v", err)
	}

	defer adminListener.Close()

	adminServer := &http.Server{
		Handler:           admin.NewHandler(installationService),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       10 * time.Second,
		WriteTimeout:      60 * time.Second,
		IdleTimeout:       30 * time.Second,
	}

	api := &http.Server{
		Addr:              cfg.APIAddr,
		Handler:           server.NewAPI(cfg, configurationService),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       10 * time.Second,
		WriteTimeout:      60 * time.Second,
		IdleTimeout:       30 * time.Second,
	}

	assets := &http.Server{
		Addr:              cfg.AssetAddr,
		Handler:           server.NewAssets(cfg),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       10 * time.Second,
		WriteTimeout:      60 * time.Second,
		IdleTimeout:       30 * time.Second,
	}

	ctx, stop := signal.NotifyContext(
		context.Background(),
		os.Interrupt,
		syscall.SIGTERM,
	)

	defer stop()

	failures := make(chan error, 3)

	start := func(s *http.Server) {
		log.Printf("Listening on %s", s.Addr)

		err := s.ListenAndServe()

		if err != nil && !errors.Is(err, http.ErrServerClosed) {
			failures <- err
		}
	}

	go start(api)
	go start(assets)

	go func() {
		log.Printf("Administrative socket: %s", adminListener.Addr())

		err := adminServer.Serve(adminListener)

		if err != nil && !errors.Is(err, http.ErrServerClosed) {
			failures <- err
		}
	}()

	var failed bool
	select {
	case <-ctx.Done():
		log.Println("Runtime shutting down")

	case err := <-failures:
		log.Printf("Runtime failure: %v", err)
		failed = true
	}

	shutdown, cancel := context.WithTimeout(context.Background(), 5*time.Second)

	defer cancel()

	if err := api.Shutdown(shutdown); err != nil {
		log.Printf("API shutdown: %v", err)
	}

	if err := assets.Shutdown(shutdown); err != nil {
		log.Printf("Asset shutdown: %v", err)
	}

	if err := adminServer.Shutdown(shutdown); err != nil {
		log.Printf("Administrative shutdown: %v", err)
		_ = adminServer.Close()
	}

	_ = adminListener.Close()
	if failed {
		os.Exit(1)
	}
}
