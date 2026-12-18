package configuration

import (
	"bytes"
	"embed"
	"encoding/json"
	"fmt"

	"github.com/santhosh-tekuri/jsonschema/v6"
)

//go:embed schemas/*.json
var schemaFiles embed.FS

type Validator struct {
	schemas map[string]*jsonschema.Schema
}

func NewValidator() (*Validator, error) {
	compiler := jsonschema.NewCompiler()

	compiler.AssertFormat()

	schemas := make(map[string]*jsonschema.Schema)

	names := []string{
		"theme",
		"workspace",
		"theme-history",
		"workspace-history",
		"plugin-manifest",
	}

	for _, name := range names {
		data, err := schemaFiles.ReadFile("schemas/" + name + ".json")

		if err != nil {
			return nil, err
		}

		document, err := jsonschema.UnmarshalJSON(bytes.NewReader(data))

		if err != nil {
			return nil, err
		}

		uri := "https://personal-ai.local/schemas/" + name + ".json"

		if err := compiler.AddResource(uri, document); err != nil {
			return nil, err
		}

		schema, err := compiler.Compile(uri)

		if err != nil {
			return nil, err
		}

		schemas[name] = schema
	}

	return &Validator{
		schemas: schemas,
	}, nil
}

func (v *Validator) validate(name string, value json.RawMessage) error {
	schema, exists := v.schemas[name]

	if !exists {
		return fmt.Errorf("unknown schema: %s", name)
	}

	document, err := jsonschema.UnmarshalJSON(bytes.NewReader(value))

	if err != nil {
		return err
	}

	return schema.Validate(document)
}

func (v *Validator) ValidateValue(domain Domain, value json.RawMessage) error {
	if err := v.validate(string(domain), value); err != nil {
		return err
	}

	if domain == DomainWorkspace {
		return validateWorkspace(value)
	}

	return nil
}

func (v *Validator) ValidateHistory(domain Domain, history History) error {
	data, err := json.Marshal(history)

	if err != nil {
		return err
	}

	if err := v.validate(string(domain)+"-history", data); err != nil {
		return err
	}

	seen := make(map[string]bool)

	for _, revision := range history.Revisions {
		if seen[revision.ID] {
			return fmt.Errorf("duplicate revision ID")
		}

		seen[revision.ID] = true

		if err := v.ValidateValue(domain, revision.Value); err != nil {
			return err
		}
	}

	return nil
}

func (v *Validator) ValidateManifest(value json.RawMessage) error {
	return v.validate("plugin-manifest", value)
}
