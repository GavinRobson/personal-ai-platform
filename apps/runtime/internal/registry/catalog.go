package registry

import (
	"net/url"
	"strings"
)

func (r Registry) Catalog(assetOrigin string) ([]CatalogPlugin, error) {
	catalog := make([]CatalogPlugin, 0, len(r.Plugins))

	for _, plugin := range r.Plugins {
		identity, err := Identity(plugin.Manifest)
		if err != nil {
			return nil, err
		}

		segments := strings.Split(identity.Entrypoint, "/")

		for i, segment := range segments {
			segments[i] = url.PathEscape(segment)
		}

		entryURL := strings.TrimRight(assetOrigin, "/") +
			"/plugins/" +
			identity.PluginID +
			"/" +
			identity.Version +
			"/" +
			strings.Join(segments, "/")

		catalog = append(catalog, CatalogPlugin{
			Manifest: plugin.Manifest,
			EntryURL: entryURL,
		})
	}

	return catalog, nil
}
