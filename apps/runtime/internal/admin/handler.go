package admin

import (
	"encoding/json"
	"errors"
	"io"
	"log"
	"mime"
	"net/http"

	"personal-ai-platform/runtime/internal/installer"
)

func NewHandler(
	service *installer.Service,
) http.Handler {
	mux := http.NewServeMux()

	mux.HandleFunc(
		"GET /plugins",
		func(w http.ResponseWriter, r *http.Request) {
			result, err := service.List()

			if err != nil {
				writeError(w, err)
				return
			}

			writeJSON(
				w,
				http.StatusOK,
				result,
			)
		},
	)

	mux.HandleFunc(
		"POST /plugins/install",
		func(w http.ResponseWriter, r *http.Request) {
			mediaType, _, err :=
				mime.ParseMediaType(
					r.Header.Get("Content-Type"),
				)

			if err != nil ||
				mediaType != "application/octet-stream" {
				writeJSON(
					w,
					http.StatusUnsupportedMediaType,
					map[string]string{
						"error": "binary artifact required",
					},
				)

				return
			}

			r.Body = http.MaxBytesReader(
				w,
				r.Body,
				installer.MaxArchiveBytes,
			)

			defer r.Body.Close()

			data, err := io.ReadAll(r.Body)

			if err != nil {
				writeJSON(
					w,
					http.StatusBadRequest,
					map[string]string{
						"error": "invalid or oversized artifact",
					},
				)

				return
			}

			result, err := service.Install(
				data,
				r.Header.Get("X-PAI-SHA256"),
			)

			if err != nil {
				writeError(w, err)
				return
			}

			writeJSON(
				w,
				http.StatusCreated,
				result,
			)
		},
	)

	mux.HandleFunc(
		"POST /plugins/activate",
		func(w http.ResponseWriter, r *http.Request) {
			mediaType, _, err :=
				mime.ParseMediaType(
					r.Header.Get("Content-Type"),
				)

			if err != nil ||
				mediaType != "application/json" {
				writeJSON(
					w,
					http.StatusUnsupportedMediaType,
					map[string]string{
						"error": "JSON body required",
					},
				)

				return
			}

			r.Body = http.MaxBytesReader(
				w,
				r.Body,
				4096,
			)

			defer r.Body.Close()

			var request installer.ActivationRequest

			decoder := json.NewDecoder(r.Body)

			decoder.DisallowUnknownFields()

			if err := decoder.Decode(
				&request,
			); err != nil {
				writeJSON(
					w,
					http.StatusBadRequest,
					map[string]string{
						"error": "invalid activation request",
					},
				)

				return
			}

			if err := decoder.Decode(new(any)); err != io.EOF {
				writeJSON(
					w,
					http.StatusBadRequest,
					map[string]string{
						"error": "unexpected trailing data",
					},
				)

				return
			}

			result, err := service.Activate(
				request,
			)

			if err != nil {
				writeError(w, err)
				return
			}

			writeJSON(
				w,
				http.StatusOK,
				result,
			)
		},
	)

	return mux
}

func writeJSON(
	w http.ResponseWriter,
	status int,
	value any,
) {
	w.Header().Set(
		"Content-Type",
		"application/json",
	)

	w.Header().Set(
		"Cache-Control",
		"no-store",
	)

	w.Header().Set(
		"X-Content-Type-Options",
		"nosniff",
	)

	w.WriteHeader(status)

	if err := json.NewEncoder(w).Encode(value); err != nil {
		log.Printf("admin response: %v", err)
	}
}

func writeError(
	w http.ResponseWriter,
	err error,
) {
	status := http.StatusInternalServerError

	message := "administrative operation failed"

	switch {
	case errors.Is(
		err,
		installer.ErrInvalidArtifact,
	):
		status = http.StatusBadRequest
		message = err.Error()

	case errors.Is(
		err,
		installer.ErrIncompatible,
	):
		status = http.StatusBadRequest
		message = err.Error()

	case errors.Is(
		err,
		installer.ErrVersionExists,
	):
		status = http.StatusConflict
		message = err.Error()

	case errors.Is(
		err,
		installer.ErrNotInstalled,
	):
		status = http.StatusNotFound
		message = err.Error()

	default:
		log.Printf(
			"admin operation: %v",
			err,
		)
	}

	writeJSON(
		w,
		status,
		map[string]string{
			"error": message,
		},
	)
}
