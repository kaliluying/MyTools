package store

import (
	"errors"
	"sort"
	"strings"
	"sync"

	"mytools/internal/data"
	"mytools/internal/model"
)

var (
	ErrNotFound = errors.New("not found")
	ErrInvalid  = errors.New("invalid")
)

type Store struct {
	mu         sync.RWMutex
	categories []model.Category
	software   []model.SoftwareItem
}

func New() (*Store, error) {
	categories, err := data.Categories()
	if err != nil {
		return nil, err
	}
	software, err := data.Software()
	if err != nil {
		return nil, err
	}
	s := &Store{categories: categories, software: software}
	s.sortLocked()
	return s, nil
}

func (s *Store) sortLocked() {
	sort.Slice(s.categories, func(i, j int) bool { return s.categories[i].ID < s.categories[j].ID })
	sort.Slice(s.software, func(i, j int) bool { return s.software[i].Name < s.software[j].Name })
}

func (s *Store) Categories() []model.Category {
	s.mu.RLock()
	defer s.mu.RUnlock()
	out := make([]model.Category, len(s.categories))
	copy(out, s.categories)
	return out
}

func (s *Store) Category(id string) (model.Category, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	for _, c := range s.categories {
		if c.ID == id {
			return c, true
		}
	}
	return model.Category{}, false
}

func (s *Store) Software(category, search string) []model.SoftwareItem {
	s.mu.RLock()
	defer s.mu.RUnlock()

	category = strings.TrimSpace(category)
	search = strings.TrimSpace(search)
	if r := []rune(search); len(r) > 200 {
		search = string(r[:200])
	}
	needle := strings.ToLower(search)

	out := make([]model.SoftwareItem, 0, len(s.software))
	for _, item := range s.software {
		if category != "" && category != "all" && !hasCategory(item, category) {
			continue
		}
		if needle != "" {
			if !strings.Contains(strings.ToLower(item.Name), needle) &&
				!strings.Contains(strings.ToLower(item.Description), needle) &&
				!strings.Contains(strings.ToLower(item.FullDescription), needle) {
				continue
			}
		}
		out = append(out, cloneSoftware(item))
	}
	return out
}

func (s *Store) SoftwareByID(id string) (model.SoftwareItem, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	for _, item := range s.software {
		if item.ID == id {
			return cloneSoftware(item), true
		}
	}
	return model.SoftwareItem{}, false
}

func (s *Store) Create(item model.SoftwareItem) (model.SoftwareItem, error) {
	if err := ValidateSoftware(item); err != nil {
		return model.SoftwareItem{}, err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	for _, existing := range s.software {
		if existing.ID == item.ID {
			return model.SoftwareItem{}, ErrInvalid
		}
	}
	item = normalizeSoftware(item, s.categories)
	s.software = append(s.software, item)
	s.sortLocked()
	return cloneSoftware(item), nil
}

func (s *Store) Update(id string, item model.SoftwareItem) (model.SoftwareItem, error) {
	item.ID = id
	if err := ValidateSoftware(item); err != nil {
		return model.SoftwareItem{}, err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	for i := range s.software {
		if s.software[i].ID == id {
			item = normalizeSoftware(item, s.categories)
			s.software[i] = item
			s.sortLocked()
			return cloneSoftware(item), nil
		}
	}
	return model.SoftwareItem{}, ErrNotFound
}

func (s *Store) Delete(id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	for i := range s.software {
		if s.software[i].ID == id {
			s.software = append(s.software[:i], s.software[i+1:]...)
			return nil
		}
	}
	return ErrNotFound
}

func ValidateSoftware(item model.SoftwareItem) error {
	if strings.TrimSpace(item.ID) == "" || strings.TrimSpace(item.Name) == "" {
		return ErrInvalid
	}
	if len([]rune(item.Name)) > 200 || len([]rune(item.Icon)) > 500 || len([]rune(item.Description)) > 500 {
		return ErrInvalid
	}
	for _, link := range item.Links {
		if strings.TrimSpace(link.Label) == "" || strings.TrimSpace(link.URL) == "" {
			return ErrInvalid
		}
	}
	return nil
}

func normalizeSoftware(item model.SoftwareItem, categories []model.Category) model.SoftwareItem {
	known := make(map[string]bool, len(categories))
	for _, c := range categories {
		known[c.ID] = true
	}
	cats := make([]string, 0, len(item.Category))
	seen := map[string]bool{}
	for _, id := range item.Category {
		if known[id] && !seen[id] {
			cats = append(cats, id)
			seen[id] = true
		}
	}
	links := item.Links
	if links == nil {
		links = []model.Link{}
	}
	item.Category = cats
	item.Links = links
	return item
}

func hasCategory(item model.SoftwareItem, category string) bool {
	for _, c := range item.Category {
		if c == category {
			return true
		}
	}
	return false
}

func cloneSoftware(item model.SoftwareItem) model.SoftwareItem {
	item.Category = append([]string{}, item.Category...)
	item.Links = append([]model.Link{}, item.Links...)
	return item
}
