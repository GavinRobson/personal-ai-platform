package server

import (
	"io/fs"
	"net/http"
	"os"
	"strings"

	"personal-ai-platform/runtime/internal/config"
	"personal-ai-platform/runtime/internal/registry"
)

func NewAssets(cfg config.Config) http.Handler {
	mux := http.NewServeMux()

	mux.HandleFunc(
		"/plugins/",
		func(w http.ResponseWriter, r *http.Request) {
			if r.Method != http.MethodGet && r.Method != http.MethodHead {
				w.Header().Set("Allow", "GET, HEAD")

				http.Error(
					w,
					"method not allowed",
					http.StatusMethodNotAllowed,
				)

				return
			}

			requested := strings.TrimPrefix(r.URL.Path, "/plugins/")

			parts := strings.SplitN(requested, "/", 3)

			if len(parts) != 3 || !registry.ValidAssetPath(requested) {
				http.NotFound(w, r)
				return
			}

			pluginID := parts[0]
			version := parts[1]

			installed, err := registry.Load(cfg.RegistryPath())

			if err != nil {
				http.Error(
					w,
					"plugin registry unavailable",
					http.StatusServiceUnavailable,
				)

				return
			}

			registered := false

			for _, plugin := range installed.Plugins {
				identity, err := registry.Identity(plugin.Manifest)

				if err == nil && identity.PluginID == pluginID && identity.Version == version {
					registered = true
					break
				}
			}

			if !registered {
				http.NotFound(w, r)
				return
			}

			root, err := os.OpenRoot(cfg.PluginsPath())

			if err != nil {
				http.NotFound(w, r)
				return
			}

			defer root.Close()

			for current, remaining := "", requested; remaining != ""; {
				segment, rest, _ := strings.Cut(remaining, "/")
				if current == "" {
					current = segment
				} else {
					current += "/" + segment
				}
				info, err := root.Lstat(current)
				if err != nil || info.Mode()&fs.ModeSymlink != 0 {
					http.NotFound(w, r)
					return
				}
				remaining = rest
			}

			file, err := root.Open(requested)

			if err != nil {
				http.NotFound(w, r)
				return
			}

			defer file.Close()

			info, err := file.Stat()

			if err != nil || !info.Mode().IsRegular() {
				http.NotFound(w, r)
				return
			}

			w.Header().Set("Access-Control-Allow-Origin", "*")
			w.Header().Set("X-Content-Type-Options", "nosniff")
			w.Header().Set("Cache-Control", "no-cache")
			w.Header().Set(
				"Content-Security-Policy",
				"default-src 'none'; "+
					"script-src "+cfg.AssetOrigin+"; "+
					"style-src "+cfg.AssetOrigin+" 'unsafe-inline'; "+
					"img-src "+cfg.AssetOrigin+" data:; "+
					"font-src "+cfg.AssetOrigin+"; "+
					"connect-src 'none'; "+
					"object-src 'none'; "+
					"base-uri 'none'; "+
					"form-action 'none'",
			)

			http.ServeContent(
				w,
				r,
				info.Name(),
				info.ModTime(),
				file,
			)
		},
	)

	return requireHost(mux, cfg.AssetAddr)
}
