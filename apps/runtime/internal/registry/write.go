package registry

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
)

func Save(
	filename string,
	value Registry,
) error {
	data, err := json.MarshalIndent(
		value,
		"",
		"  ",
	)

	if err != nil {
		return err
	}

	if len(data) > MaxRegistryBytes {
		return fmt.Errorf(
			"registry exceeds size limit",
		)
	}

	file, err := os.CreateTemp(
		filepath.Dir(filename),
		".registry-*",
	)

	if err != nil {
		return err
	}

	temporary := file.Name()

	defer os.Remove(temporary)
	defer file.Close()

	if _, err := file.Write(data); err != nil {
		return err
	}

	if err := file.Sync(); err != nil {
		return err
	}

	if err := file.Close(); err != nil {
		return err
	}

	// Reuse the existing registry validation
	// before publishing the new registry.
	if _, err := Load(temporary); err != nil {
		return err
	}

	return os.Rename(
		temporary,
		filename,
	)
}
