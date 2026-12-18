package configuration

import (
	"bytes"
	"encoding/json"
	"errors"
	"io"
	"os"
	"path/filepath"
)

const MaxHistoryBytes = 8 * 1024 * 1024

func decodeJSON(
	reader io.Reader,
	destination any,
) error {
	decoder := json.NewDecoder(reader)

	decoder.DisallowUnknownFields()

	if err := decoder.Decode(
		destination,
	); err != nil {
		return err
	}

	if err := decoder.Decode(
		new(any),
	); err != io.EOF {
		return errors.New(
			"unexpected trailing JSON data",
		)
	}

	return nil
}

func readHistory(filename string) (History, error) {
	var history History

	file, err := os.Open(filename)

	if errors.Is(err, os.ErrNotExist) {
		return history, ErrNotInitialized
	}

	if err != nil {
		return history, err
	}

	defer file.Close()

	data, err := io.ReadAll(
		io.LimitReader(
			file,
			MaxHistoryBytes+1,
		),
	)

	if err != nil {
		return history, err
	}

	if len(data) > MaxHistoryBytes {
		return history, errors.New(
			"configuration history exceeds size limit",
		)
	}

	err = decodeJSON(
		bytes.NewReader(data),
		&history,
	)

	return history, err
}

func writeHistory(
	filename string,
	history History,
) error {
	data, err := json.MarshalIndent(
		history,
		"",
		"  ",
	)

	if err != nil {
		return err
	}

	if len(data) > MaxHistoryBytes {
		return errors.New(
			"configuration history exceeds size limit",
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
		".configuration-*",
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

	// Publish the complete history only after
	// it has been successfully written.
	if err := os.Rename(
		temporary,
		filename,
	); err != nil {
		return err
	}

	return nil
}
