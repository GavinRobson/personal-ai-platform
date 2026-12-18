package installer

import (
	"archive/zip"
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
	"unicode"

	"personal-ai-platform/runtime/internal/registry"
)

type ExtractedArtifact struct {
	Manifest json.RawMessage

	Identity Manifest

	SHA256 string
}

func validArchivePath(name string) bool {
	if len([]byte(name)) > 512 ||
		!registry.ValidAssetPath(name) {
		return false
	}

	for _, character := range name {
		if unicode.IsControl(character) {
			return false
		}
	}

	return true
}

func validDigest(value string) bool {
	if len(value) != 64 ||
		value != strings.ToLower(value) {
		return false
	}

	_, err := hex.DecodeString(value)

	return err == nil
}

func inspectArchive(
	data []byte,
	expectedDigest string,
	validator ManifestValidator,
) (*zip.Reader, ExtractedArtifact, error) {
	var result ExtractedArtifact

	if len(data) == 0 ||
		len(data) > MaxArchiveBytes {
		return nil, result, fmt.Errorf(
			"%w: invalid archive size",
			ErrInvalidArtifact,
		)
	}

	if !validDigest(expectedDigest) {
		return nil, result, fmt.Errorf(
			"%w: invalid expected digest",
			ErrInvalidArtifact,
		)
	}

	sum := sha256.Sum256(data)

	result.SHA256 = hex.EncodeToString(
		sum[:],
	)

	if result.SHA256 != expectedDigest {
		return nil, result, fmt.Errorf(
			"%w: SHA-256 mismatch",
			ErrInvalidArtifact,
		)
	}

	reader, err := zip.NewReader(
		bytes.NewReader(data),
		int64(len(data)),
	)

	if err != nil {
		return nil, result, fmt.Errorf(
			"%w: %v",
			ErrInvalidArtifact,
			err,
		)
	}

	if len(reader.File) == 0 ||
		len(reader.File) > MaxFiles {
		return nil, result, fmt.Errorf(
			"%w: invalid file count",
			ErrInvalidArtifact,
		)
	}

	seen := make(map[string]bool)

	var total uint64

	var manifestFile *zip.File

	for _, file := range reader.File {
		if !validArchivePath(file.Name) {
			return nil, result, fmt.Errorf(
				"%w: unsafe path %s",
				ErrInvalidArtifact,
				file.Name,
			)
		}

		if !file.Mode().IsRegular() {
			return nil, result, fmt.Errorf(
				"%w: non-regular archive entry",
				ErrInvalidArtifact,
			)
		}

		// Reject case-insensitive duplicates for
		// compatibility with macOS filesystems.
		key := strings.ToLower(file.Name)

		if seen[key] {
			return nil, result, fmt.Errorf(
				"%w: duplicate archive path %s",
				ErrInvalidArtifact,
				file.Name,
			)
		}

		seen[key] = true

		if file.UncompressedSize64 > MaxFileBytes {
			return nil, result, fmt.Errorf(
				"%w: file exceeds size limit",
				ErrInvalidArtifact,
			)
		}

		total += file.UncompressedSize64

		if total > MaxTotalBytes {
			return nil, result, fmt.Errorf(
				"%w: archive exceeds extraction limit",
				ErrInvalidArtifact,
			)
		}

		switch {
		case file.Name == "manifest.json":
			manifestFile = file

		case strings.HasPrefix(file.Name, "dist/"):
			if !validArchivePath(
				strings.TrimPrefix(
					file.Name,
					"dist/",
				),
			) {
				return nil, result, ErrInvalidArtifact
			}

		default:
			return nil, result, fmt.Errorf(
				"%w: unexpected archive entry %s",
				ErrInvalidArtifact,
				file.Name,
			)
		}
	}

	if manifestFile == nil {
		return nil, result, fmt.Errorf(
			"%w: missing manifest.json",
			ErrInvalidArtifact,
		)
	}

	if manifestFile.UncompressedSize64 >
		MaxManifestBytes {
		return nil, result, fmt.Errorf(
			"%w: manifest exceeds size limit",
			ErrInvalidArtifact,
		)
	}

	raw, err := readZipFile(
		manifestFile,
		MaxManifestBytes,
	)

	if err != nil {
		return nil, result, fmt.Errorf(
			"%w: %v",
			ErrInvalidArtifact,
			err,
		)
	}

	result.Manifest = json.RawMessage(raw)

	result.Identity, err = ValidateManifest(
		validator,
		result.Manifest,
	)

	if err != nil {
		return nil, result, err
	}

	entrypoint := "dist/" +
		result.Identity.Entrypoint

	found := false

	for _, file := range reader.File {
		if file.Name == entrypoint {
			found = true
			break
		}
	}

	if !found {
		return nil, result, fmt.Errorf(
			"%w: missing entrypoint",
			ErrInvalidArtifact,
		)
	}

	return reader, result, nil
}

func readZipFile(
	file *zip.File,
	limit int64,
) ([]byte, error) {
	source, err := file.Open()

	if err != nil {
		return nil, err
	}

	defer source.Close()

	data, err := io.ReadAll(
		io.LimitReader(
			source,
			limit+1,
		),
	)

	if err != nil {
		return nil, err
	}

	if int64(len(data)) > limit ||
		uint64(len(data)) != file.UncompressedSize64 {
		return nil, fmt.Errorf(
			"archive entry size mismatch",
		)
	}

	return data, nil
}

func extractArchive(
	reader *zip.Reader,
	destination string,
) error {
	root, err := os.OpenRoot(destination)

	if err != nil {
		return err
	}

	defer root.Close()

	var total int64

	for _, file := range reader.File {
		if !strings.HasPrefix(
			file.Name,
			"dist/",
		) {
			continue
		}

		name := strings.TrimPrefix(
			file.Name,
			"dist/",
		)

		if !validArchivePath(name) {
			return ErrInvalidArtifact
		}

		data, err := readZipFile(
			file,
			MaxFileBytes,
		)

		if err != nil {
			return fmt.Errorf(
				"%w: %v",
				ErrInvalidArtifact,
				err,
			)
		}

		total += int64(len(data))

		if total > MaxTotalBytes {
			return ErrInvalidArtifact
		}

		directory := filepath.Dir(name)

		if directory != "." {
			if err := root.MkdirAll(
				directory,
				0700,
			); err != nil {
				return err
			}
		}

		output, err := root.OpenFile(
			name,
			os.O_WRONLY|
				os.O_CREATE|
				os.O_EXCL,
			0600,
		)

		if err != nil {
			return err
		}

		_, writeErr := output.Write(data)

		closeErr := output.Close()

		if writeErr != nil {
			return writeErr
		}

		if closeErr != nil {
			return closeErr
		}
	}

	return nil
}
