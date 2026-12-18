package main

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"strings"
	"time"

	"personal-ai-platform/runtime/internal/admin"
	"personal-ai-platform/runtime/internal/config"
	"personal-ai-platform/runtime/internal/installer"
)

func usage() {
	fmt.Fprint(
		os.Stderr,
		`Personal AI Platform CLI

Usage:

  paictl list

  paictl install <artifact> <sha256>

  paictl activate <plugin-id> <version>
`,
	)
}

func newClient(
	socket string,
) *http.Client {
	transport := &http.Transport{
		DialContext: func(
			ctx context.Context,
			network string,
			address string,
		) (net.Conn, error) {
			dialer := &net.Dialer{}

			return dialer.DialContext(
				ctx,
				"unix",
				socket,
			)
		},
	}

	return &http.Client{
		Transport: transport,

		Timeout: 90 * time.Second,

		CheckRedirect: func(
			req *http.Request,
			via []*http.Request,
		) error {
			return http.ErrUseLastResponse
		},
	}
}

func execute(
	client *http.Client,
	method string,
	path string,
	body io.Reader,
	contentType string,
	digest string,
) error {
	request, err := http.NewRequest(
		method,
		"http://runtime"+path,
		body,
	)

	if err != nil {
		return err
	}

	if contentType != "" {
		request.Header.Set(
			"Content-Type",
			contentType,
		)
	}

	if digest != "" {
		request.Header.Set(
			"X-PAI-SHA256",
			digest,
		)
	}

	response, err := client.Do(request)

	if err != nil {
		return fmt.Errorf(
			"unable to contact runtime: %w",
			err,
		)
	}

	defer response.Body.Close()

	const maxResponse = 16 * 1024 * 1024

	data, err := io.ReadAll(
		io.LimitReader(
			response.Body,
			maxResponse+1,
		),
	)

	if err != nil {
		return err
	}

	if len(data) > maxResponse {
		return fmt.Errorf(
			"runtime response exceeds size limit",
		)
	}

	if response.StatusCode < 200 ||
		response.StatusCode >= 300 {
		return fmt.Errorf(
			"runtime returned HTTP %d: %s",
			response.StatusCode,
			strings.TrimSpace(string(data)),
		)
	}

	var formatted bytes.Buffer

	if err := json.Indent(
		&formatted,
		data,
		"",
		"  ",
	); err != nil {
		fmt.Println(string(data))
		return nil
	}

	fmt.Println(formatted.String())

	return nil
}

func run() error {
	args := os.Args[1:]

	if len(args) == 0 {
		usage()

		return fmt.Errorf("missing command")
	}

	cfg := config.Load()

	client := newClient(
		admin.SocketPath(
			cfg.DataDir,
		),
	)

	switch args[0] {
	case "list":
		if len(args) != 1 {
			return fmt.Errorf(
				"usage: paictl list",
			)
		}

		return execute(
			client,
			http.MethodGet,
			"/plugins",
			nil,
			"",
			"",
		)

	case "install":
		if len(args) != 3 {
			return fmt.Errorf(
				"usage: paictl install <artifact> <sha256>",
			)
		}

		file, err := os.Open(args[1])

		if err != nil {
			return err
		}

		defer file.Close()

		info, err := file.Stat()

		if err != nil {
			return err
		}

		if !info.Mode().IsRegular() ||
			info.Size() > installer.MaxArchiveBytes {
			return fmt.Errorf(
				"invalid or oversized artifact file",
			)
		}

		return execute(
			client,
			http.MethodPost,
			"/plugins/install",
			file,
			"application/octet-stream",
			strings.TrimSpace(args[2]),
		)

	case "activate":
		if len(args) != 3 {
			return fmt.Errorf(
				"usage: paictl activate <plugin-id> <version>",
			)
		}

		body, err := json.Marshal(
			installer.ActivationRequest{
				PluginID: args[1],

				Version: args[2],
			},
		)

		if err != nil {
			return err
		}

		return execute(
			client,
			http.MethodPost,
			"/plugins/activate",
			bytes.NewReader(body),
			"application/json",
			"",
		)

	default:
		usage()

		return fmt.Errorf(
			"unknown command: %s",
			args[0],
		)
	}
}

func main() {
	if err := run(); err != nil {
		fmt.Fprintln(
			os.Stderr,
			err,
		)

		os.Exit(1)
	}
}
