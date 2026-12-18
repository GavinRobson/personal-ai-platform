package admin

import (
	"errors"
	"os"
	"runtime"
	"testing"
)

func TestListenCreatesPrivateSocketAndCleansUp(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("Unix sockets are not supported on Windows")
	}

	dataDirectory, err := os.MkdirTemp("/tmp", "pai-")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if err := os.RemoveAll(dataDirectory); err != nil {
			t.Errorf("remove temporary data directory: %v", err)
		}
	})

	listener, err := Listen(dataDirectory)
	if err != nil {
		t.Fatal(err)
	}

	directoryInfo, err := os.Stat(dataDirectory + "/admin")
	if err != nil {
		listener.Close()
		t.Fatal(err)
	}
	if got := directoryInfo.Mode().Perm(); got != 0o700 {
		listener.Close()
		t.Fatalf("admin directory permissions %04o, want 0700", got)
	}

	socket := SocketPath(dataDirectory)
	socketInfo, err := os.Lstat(socket)
	if err != nil {
		listener.Close()
		t.Fatal(err)
	}
	if got := socketInfo.Mode().Perm(); got != 0o600 {
		listener.Close()
		t.Fatalf("socket permissions %04o, want 0600", got)
	}

	if err := listener.Close(); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Lstat(socket); !errors.Is(err, os.ErrNotExist) {
		t.Fatalf("socket remains after close: %v", err)
	}
}
