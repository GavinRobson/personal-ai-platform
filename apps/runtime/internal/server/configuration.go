package server

import (
	"encoding/json"
	"errors"
	"io"
	"log"
	"mime"
	"net/http"

	"personal-ai-platform/runtime/internal/configuration"
)

func RegisterConfigurationRoutes(
	mux *http.ServeMux,
	service *configuration.Service,
	shellOrigin string,
) {
	mux.HandleFunc(
		"GET /api/v1/config/{domain}",

		func(w http.ResponseWriter, r *http.Request) {
			domain, err := configuration.ParseDomain(
				r.PathValue("domain"),
			)

			if err != nil {
				http.NotFound(w, r)
				return
			}

			history, err := service.Get(domain)

			if err != nil {
				writeConfigurationError(w, err)
				return
			}

			writeJSON(w, http.StatusOK, history)
		},
	)

	mux.HandleFunc(
		"POST /api/v1/config/{domain}/initialize",

		func(w http.ResponseWriter, r *http.Request) {
			if !validateConfigurationRequest(
				w,
				r,
				shellOrigin,
			) {
				return
			}

			domain, err := configuration.ParseDomain(
				r.PathValue("domain"),
			)

			if err != nil {
				http.NotFound(w, r)
				return
			}

			var history configuration.History

			if !readConfigurationBody(
				w,
				r,
				&history,
			) {
				return
			}

			result, err := service.Initialize(
				domain,
				history,
			)

			if err != nil {
				writeConfigurationError(w, err)
				return
			}

			writeJSON(w, http.StatusCreated, result)
		},
	)

	mux.HandleFunc(
		"POST /api/v1/config/{domain}/commit",

		func(w http.ResponseWriter, r *http.Request) {
			if !validateConfigurationRequest(
				w,
				r,
				shellOrigin,
			) {
				return
			}

			domain, err := configuration.ParseDomain(
				r.PathValue("domain"),
			)

			if err != nil {
				http.NotFound(w, r)
				return
			}

			var request configuration.CommitRequest

			if !readConfigurationBody(
				w,
				r,
				&request,
			) {
				return
			}

			history, err := service.Commit(
				domain,
				request,
			)

			if err != nil {
				writeConfigurationError(w, err)
				return
			}

			writeJSON(w, http.StatusOK, history)
		},
	)
}

func validateConfigurationRequest(
	w http.ResponseWriter,
	r *http.Request,
	shellOrigin string,
) bool {
	if r.Header.Get("Origin") != shellOrigin ||
		r.Header.Get("X-PAI-Client") != "shell" {
		writeJSON(
			w,
			http.StatusForbidden,
			map[string]string{
				"error": "untrusted request origin",
			},
		)

		return false
	}

	mediaType, _, err := mime.ParseMediaType(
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

		return false
	}

	return true
}

func readConfigurationBody(
	w http.ResponseWriter,
	r *http.Request,
	destination any,
) bool {
	r.Body = http.MaxBytesReader(
		w,
		r.Body,
		configuration.MaxHistoryBytes,
	)

	defer r.Body.Close()

	decoder := json.NewDecoder(r.Body)

	decoder.DisallowUnknownFields()

	if err := decoder.Decode(destination); err != nil {
		writeJSON(
			w,
			http.StatusBadRequest,
			map[string]string{
				"error": "invalid JSON body",
			},
		)

		return false
	}

	if err := decoder.Decode(new(any)); err != io.EOF {
		writeJSON(
			w,
			http.StatusBadRequest,
			map[string]string{
				"error": "unexpected trailing data",
			},
		)

		return false
	}

	return true
}

func writeConfigurationError(
	w http.ResponseWriter,
	err error,
) {
	status := http.StatusInternalServerError
	message := "configuration operation failed"

	switch {
	case errors.Is(
		err,
		configuration.ErrNotInitialized,
	):
		status = http.StatusNotFound
		message = "configuration not initialized"

	case errors.Is(
		err,
		configuration.ErrAlreadyInitialized,
	):
		status = http.StatusConflict
		message = "configuration already initialized"

	case errors.Is(
		err,
		configuration.ErrConflict,
	):
		status = http.StatusConflict
		message = "configuration has changed; reload before retrying"

	case errors.Is(
		err,
		configuration.ErrInvalid,
	):
		status = http.StatusBadRequest
		message = err.Error()

	default:
		log.Printf(
			"configuration operation: %v",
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
