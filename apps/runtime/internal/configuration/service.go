package configuration

import (
	"crypto/rand"
	"encoding/json"
	"fmt"
	"path/filepath"
	"sync"
	"time"
)

type CapabilityValidator func(
	value json.RawMessage,
) error

type Service struct {
	directory string

	validator *Validator

	validateCapabilities CapabilityValidator

	mu sync.Mutex
}

func NewService(
	directory string,
	validator *Validator,
	validateCapabilities CapabilityValidator,
) *Service {
	return &Service{
		directory: directory,

		validator: validator,

		validateCapabilities: validateCapabilities,
	}
}

func (s *Service) filename(
	domain Domain,
) string {
	return filepath.Join(
		s.directory,
		string(domain)+".json",
	)
}

func (s *Service) load(
	domain Domain,
) (History, error) {
	history, err := readHistory(
		s.filename(domain),
	)

	if err != nil {
		return History{}, err
	}

	if err := s.validator.ValidateHistory(
		domain,
		history,
	); err != nil {
		return History{}, fmt.Errorf(
			"stored configuration is invalid: %w",
			err,
		)
	}

	return history, nil
}

func (s *Service) Get(
	domain Domain,
) (History, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	return s.load(domain)
}

func (s *Service) validateCurrent(
	domain Domain,
	value json.RawMessage,
) error {
	if err := s.validator.ValidateValue(
		domain,
		value,
	); err != nil {
		return fmt.Errorf(
			"%w: %v",
			ErrInvalid,
			err,
		)
	}

	if domain == DomainWorkspace &&
		s.validateCapabilities != nil {
		if err := s.validateCapabilities(
			value,
		); err != nil {
			return fmt.Errorf(
				"%w: %v",
				ErrInvalid,
				err,
			)
		}
	}

	return nil
}

func (s *Service) Initialize(
	domain Domain,
	history History,
) (History, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	_, err := s.load(domain)

	if err == nil {
		return History{}, ErrAlreadyInitialized
	}

	if err != ErrNotInitialized {
		return History{}, err
	}

	if err := s.validator.ValidateHistory(
		domain,
		history,
	); err != nil {
		return History{}, fmt.Errorf(
			"%w: %v",
			ErrInvalid,
			err,
		)
	}

	if err := s.validateCurrent(
		domain,
		history.Revisions[0].Value,
	); err != nil {
		return History{}, err
	}

	if err := writeHistory(
		s.filename(domain),
		history,
	); err != nil {
		return History{}, err
	}

	return history, nil
}

func (s *Service) Commit(
	domain Domain,
	request CommitRequest,
) (History, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	history, err := s.load(domain)

	if err != nil {
		return History{}, err
	}

	current := history.Revisions[0]

	if request.BaseRevisionID != current.ID {
		return History{}, ErrConflict
	}

	switch request.Reason {
	case "selection", "custom":
		if request.RestoredFrom != "" {
			return History{}, ErrInvalid
		}

	case "restore":
		var source *Revision

		for _, revision := range history.Revisions {
			if revision.ID == request.RestoredFrom {
				source = &revision
				break
			}
		}

		if source == nil {
			return History{}, fmt.Errorf(
				"%w: restore revision not found",
				ErrInvalid,
			)
		}

		// Restore the authoritative stored value,
		// not a modified value supplied by a client.
		request.Value = source.Value

	default:
		return History{}, ErrInvalid
	}

	if err := s.validateCurrent(
		domain,
		request.Value,
	); err != nil {
		return History{}, err
	}

	id, err := newRevisionID()

	if err != nil {
		return History{}, err
	}

	revision := Revision{
		ID: id,

		CreatedAt: time.Now().
			UTC().
			Format(time.RFC3339Nano),

		Value: request.Value,

		Reason: request.Reason,

		RestoredFrom: request.RestoredFrom,
	}

	history.Revisions = append(
		[]Revision{revision},
		history.Revisions...,
	)

	if len(history.Revisions) > MaxRevisions {
		history.Revisions =
			history.Revisions[:MaxRevisions]
	}

	if err := s.validator.ValidateHistory(
		domain,
		history,
	); err != nil {
		return History{}, err
	}

	if err := writeHistory(
		s.filename(domain),
		history,
	); err != nil {
		return History{}, err
	}

	return history, nil
}

func newRevisionID() (string, error) {
	var value [16]byte

	if _, err := rand.Read(value[:]); err != nil {
		return "", err
	}

	// UUID version 4.
	value[6] = (value[6] & 0x0f) | 0x40

	// RFC-compatible variant.
	value[8] = (value[8] & 0x3f) | 0x80

	return fmt.Sprintf(
		"%x-%x-%x-%x-%x",
		value[0:4],
		value[4:6],
		value[6:8],
		value[8:10],
		value[10:16],
	), nil
}
