package configuration

import (
	"encoding/json"
	"fmt"
)

type workspaceIdentity struct {
	DefaultPageID string `json:"defaultPageId"`

	Pages []struct {
		ID string `json:"id"`

		Layout struct {
			Type string `json:"type"`
		} `json:"layout"`

		Instances []struct {
			InstanceID string `json:"instanceId"`
			PluginID   string `json:"pluginId"`
			SurfaceID  string `json:"surfaceId"`
		} `json:"instances"`
	} `json:"pages"`

	Navigation struct {
		Items []struct {
			PageID string `json:"pageId"`
		} `json:"items"`
	} `json:"navigation"`
}

func validateWorkspace(
	value json.RawMessage,
) error {
	var workspace workspaceIdentity

	if err := json.Unmarshal(
		value,
		&workspace,
	); err != nil {
		return err
	}

	pages := make(map[string]bool)
	instances := make(map[string]bool)

	for _, page := range workspace.Pages {
		if pages[page.ID] {
			return fmt.Errorf(
				"duplicate page ID: %s",
				page.ID,
			)
		}

		pages[page.ID] = true

		if page.Layout.Type == "fullscreen" &&
			len(page.Instances) != 1 {
			return fmt.Errorf(
				"fullscreen page %s requires exactly one instance",
				page.ID,
			)
		}

		for _, instance := range page.Instances {
			if instances[instance.InstanceID] {
				return fmt.Errorf(
					"duplicate instance ID: %s",
					instance.InstanceID,
				)
			}

			instances[instance.InstanceID] = true
		}
	}

	if !pages[workspace.DefaultPageID] {
		return fmt.Errorf(
			"default page does not exist",
		)
	}

	navigationPages := make(map[string]bool)

	for _, item := range workspace.Navigation.Items {
		if !pages[item.PageID] {
			return fmt.Errorf(
				"navigation references unknown page: %s",
				item.PageID,
			)
		}

		if navigationPages[item.PageID] {
			return fmt.Errorf(
				"duplicate navigation page: %s",
				item.PageID,
			)
		}

		navigationPages[item.PageID] = true
	}

	return nil
}

func ValidateInstalledSurfaces(
	value json.RawMessage,
	manifests []json.RawMessage,
) error {
	var workspace workspaceIdentity

	if err := json.Unmarshal(
		value,
		&workspace,
	); err != nil {
		return err
	}

	type surface struct {
		ID   string `json:"id"`
		Type string `json:"type"`
	}

	type plugin struct {
		PluginID string    `json:"pluginId"`
		Surfaces []surface `json:"surfaces"`
	}

	installed := make(map[string]plugin)

	for _, raw := range manifests {
		var item plugin

		if err := json.Unmarshal(
			raw,
			&item,
		); err != nil {
			return err
		}

		// Backwards compatibility with plugins
		// that don't explicitly define surfaces.
		if len(item.Surfaces) == 0 {
			item.Surfaces = []surface{
				{
					ID:   "default",
					Type: "panel",
				},
			}
		}

		installed[item.PluginID] = item
	}

	for _, page := range workspace.Pages {
		for _, instance := range page.Instances {
			item, exists := installed[instance.PluginID]

			if !exists {
				return fmt.Errorf(
					"plugin not installed: %s",
					instance.PluginID,
				)
			}

			found := false

			for _, candidate := range item.Surfaces {
				if candidate.ID != instance.SurfaceID {
					continue
				}

				found = true

				if page.Layout.Type == "grid" &&
					candidate.Type == "page" {
					return fmt.Errorf(
						"surface %s requires fullscreen",
						instance.SurfaceID,
					)
				}

				break
			}

			if !found {
				return fmt.Errorf(
					"surface %s not found in plugin %s",
					instance.SurfaceID,
					instance.PluginID,
				)
			}
		}
	}

	return nil
}
