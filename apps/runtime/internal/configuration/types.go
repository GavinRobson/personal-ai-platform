package configuration

import (
	"encoding/json"
	"errors"
)

type Domain string

const (
	DomainTheme     Domain = "theme"
	DomainWorkspace Domain = "workspace"

	MaxRevisions = 50
)

var (
	ErrNotInitialized = errors.New(
		"configuration not initialized",
	)

	ErrAlreadyInitialized = errors.New(
		"configuration already initialized",
	)

	ErrConflict = errors.New(
		"configuration revision conflict",
	)

	ErrInvalid = errors.New(
		"invalid configuration",
	)
)

func ParseDomain(value string) (Domain, error) {
	switch Domain(value) {
	case DomainTheme:
		return DomainTheme, nil

	case DomainWorkspace:
		return DomainWorkspace, nil

	default:
		return "", ErrInvalid
	}
}

type Revision struct {
	ID           string          `json:"id"`
	CreatedAt    string          `json:"createdAt"`
	Value        json.RawMessage `json:"value"`
	Reason       string          `json:"reason"`
	RestoredFrom string          `json:"restoredFrom,omitempty"`
}

type History struct {
	Version   int        `json:"version"`
	Revisions []Revision `json:"revisions"`
}

type CommitRequest struct {
	BaseRevisionID string          `json:"baseRevisionId"`
	Value          json.RawMessage `json:"value"`
	Reason         string          `json:"reason"`
	RestoredFrom   string          `json:"restoredFrom,omitempty"`
}
