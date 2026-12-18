package admin

import (
	"errors"
	"fmt"
	"net"
	"os"
	"path/filepath"
)

func SocketPath(dataDirectory string) string {
	return filepath.Join(
		dataDirectory,
		"admin",
		"runtime.sock",
	)
}

func Listen(
	dataDirectory string,
) (*net.UnixListener, error) {
	filename := SocketPath(dataDirectory)

	directory := filepath.Dir(filename)

	if err := os.MkdirAll(
		directory,
		0700,
	); err != nil {
		return nil, err
	}

	info, err := os.Lstat(directory)

	if err != nil {
		return nil, err
	}

	if !info.IsDir() ||
		info.Mode()&os.ModeSymlink != 0 {
		return nil, fmt.Errorf(
			"invalid administrative directory",
		)
	}

	if err := os.Chmod(
		directory,
		0700,
	); err != nil {
		return nil, err
	}

	if info, err := os.Lstat(filename); err == nil {
		if info.Mode()&os.ModeSocket == 0 {
			return nil, fmt.Errorf("administrative socket path is not a socket: %s", filename)
		}

		connection, dialErr := net.Dial("unix", filename)
		if dialErr == nil {
			_ = connection.Close()
			return nil, fmt.Errorf("administrative socket is already in use: %s", filename)
		}

		var operationError *net.OpError
		if !errors.As(dialErr, &operationError) {
			return nil, fmt.Errorf("check administrative socket: %w", dialErr)
		}

		if err := os.Remove(filename); err != nil {
			return nil, fmt.Errorf("remove stale administrative socket: %w", err)
		}
	} else if !os.IsNotExist(err) {
		return nil, err
	}

	listener, err := net.ListenUnix(
		"unix",
		&net.UnixAddr{
			Name: filename,
			Net:  "unix",
		},
	)

	if err != nil {
		return nil, err
	}

	listener.SetUnlinkOnClose(true)

	if err := os.Chmod(
		filename,
		0600,
	); err != nil {
		listener.Close()

		return nil, err
	}

	return listener, nil
}
