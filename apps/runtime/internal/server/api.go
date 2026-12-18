package server

import (
	"encoding/json"
	"log"
	"net/http"

	"personal-ai-platform/runtime/internal/config"
	"personal-ai-platform/runtime/internal/configuration"
	"personal-ai-platform/runtime/internal/registry"
)

const RuntimeVersion = "0.1.0"

func NewAPI(cfg config.Config, configurationService *configuration.Service) http.Handler {
	mux := http.NewServeMux()

	mux.HandleFunc(
		"GET /api/v1/health",
		func(w http.ResponseWriter, r *http.Request) {
			writeJSON(
				w,
				http.StatusOK,
				map[string]string{
					"status":  "ok",
					"version": RuntimeVersion,
				},
			)
		},
	)

	mux.HandleFunc(
		"GET /api/v1/plugins",
		func(w http.ResponseWriter, r *http.Request) {
			installed, err := registry.Load(
				cfg.RegistryPath(),
			)

			if err != nil {
				log.Printf("registry load: %v", err)

				writeJSON(
					w,
					http.StatusServiceUnavailable,
					map[string]string{
						"error": "plugin registry unavailable",
					},
				)
				return
			}

			catalog, err := installed.Catalog(cfg.AssetOrigin)

			if err != nil {
				log.Printf("catalog generation: %v", err)
				writeJSON(
					w,
					http.StatusInternalServerError,
					map[string]string{
						"error": "catalog generation failed",
					},
				)
				return
			}

			writeJSON(
				w,
				http.StatusOK,
				catalog,
			)
		},
	)

	RegisterConfigurationRoutes(mux, configurationService, cfg.ShellOrigin)

	return requireHost(mux, cfg.APIAddr, "127.0.0.1:8080")
}

func writeJSON(w http.ResponseWriter, status int, value any) {
	w.Header().Set(
		"Content-Type",
		"application/json",
	)

	w.Header().Set(
		"Cache-Control",
		"no-store",
	)

	w.Header().Set(
		"X-Content-Type-Options",
		"nosniff",
	)

	w.WriteHeader(status)

	if err := json.NewEncoder(w).Encode(value); err != nil {
		log.Printf("write JSON: %v", err)
	}
}

func requireHost(next http.Handler, allowed ...string) http.Handler {
	hosts := make(map[string]struct{}, len(allowed))
	for _, host := range allowed {
		hosts[host] = struct{}{}
	}

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if _, ok := hosts[r.Host]; !ok {
			http.Error(w, "invalid host", http.StatusBadRequest)
			return
		}
		next.ServeHTTP(w, r)
	})
}
