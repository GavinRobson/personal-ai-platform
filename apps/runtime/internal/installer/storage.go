package installer

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"path/filepath"
)

const MaxInstallationBytes = 512 * 1024

func readInstallation(
	filename string,
) (Installation, error) {
	var result Installation

	file, err := os.Open(filename)

	if err != nil {
		return result, err
	}

	defer file.Close()

	data, err := io.ReadAll(
		io.LimitReader(
			file,
			MaxInstallationBytes+1,
		),
	)

	if err != nil {
		return result, err
	}

	if len(data) > MaxInstallationBytes {
		return result, fmt.Errorf(
			"installation metadata exceeds size limit",
		)
	}

	decoder := json.NewDecoder(
		bytes.NewReader(data),
	)

	decoder.DisallowUnknownFields()

	if err := decoder.Decode(&result); err != nil {
		return result, err
	}

	if err := decoder.Decode(new(any)); err != io.EOF {
		return result, fmt.Errorf(
			"unexpected trailing installation data",
		)
	}

	if !validDigest(result.SHA256) {
		return result, fmt.Errorf(
			"invalid installation digest",
		)
	}

	return result, nil
}

func writeInstallation(
	filename string,
	value Installation,
) error {
	data, err := json.MarshalIndent(
		value,
		"",
		"  ",
	)

	if err != nil {
		return err
	}

	if len(data) > MaxInstallationBytes {
		return fmt.Errorf(
			"installation metadata exceeds size limit",
		)
	}

	directory := filepath.Dir(filename)

	if err := os.MkdirAll(
		directory,
		0700,
	); err != nil {
		return err
	}

	file, err := os.CreateTemp(
		directory,
		".installation-*",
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

	return os.Rename(
		temporary,
		filename,
	)
}

func ensureDirectory(
	directory string,
) error {
	if err := os.MkdirAll(
		directory,
		0700,
	); err != nil {
		return err
	}

	info, err := os.Lstat(directory)

	if err != nil {
		return err
	}

	if !info.IsDir() ||
		info.Mode()&os.ModeSymlink != 0 {
		return fmt.Errorf(
			"invalid installation directory: %s",
			directory,
		)
	}

	return nil
}
