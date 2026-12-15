package data

import (
	"embed"
	"encoding/json"

	"mytools/internal/model"
)

//go:embed categories.json software.json
var files embed.FS

func Categories() ([]model.Category, error) {
	var categories []model.Category
	if err := json.Unmarshal(mustRead("categories.json"), &categories); err != nil {
		return nil, err
	}
	return categories, nil
}

func Software() ([]model.SoftwareItem, error) {
	raw := mustRead("software.json")
	var rows []struct {
		ID              string       `json:"id"`
		Name            string       `json:"name"`
		Icon            string       `json:"icon"`
		Description     string       `json:"description"`
		FullDescription string       `json:"full_description"`
		Categories      []string     `json:"categories"`
		Links           []model.Link `json:"links"`
	}
	if err := json.Unmarshal(raw, &rows); err != nil {
		return nil, err
	}
	items := make([]model.SoftwareItem, 0, len(rows))
	for _, row := range rows {
		items = append(items, model.SoftwareItem{
			ID:              row.ID,
			Name:            row.Name,
			Icon:            row.Icon,
			Description:     row.Description,
			FullDescription: row.FullDescription,
			Category:        row.Categories,
			Links:           row.Links,
		})
	}
	return items, nil
}

func mustRead(name string) []byte {
	b, err := files.ReadFile(name)
	if err != nil {
		panic(err)
	}
	return b
}
