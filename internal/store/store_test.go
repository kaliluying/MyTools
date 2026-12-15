package store

import (
	"errors"
	"strings"
	"testing"

	"mytools/internal/model"
)

func newTestStore(t *testing.T) *Store {
	t.Helper()
	s, err := New()
	if err != nil {
		t.Fatal(err)
	}
	return s
}

func TestSeedData(t *testing.T) {
	s := newTestStore(t)
	cats := s.Categories()
	if len(cats) != 9 {
		t.Fatalf("categories = %d, want 9", len(cats))
	}
	if _, ok := s.Category("dev"); !ok {
		t.Fatal("missing dev category")
	}
	all := s.Software("", "")
	if len(all) != 22 {
		t.Fatalf("software = %d, want 22", len(all))
	}
}

func TestSoftwareFilters(t *testing.T) {
	s := newTestStore(t)
	dev := s.Software("dev", "")
	if len(dev) == 0 {
		t.Fatal("expected dev software")
	}
	for _, item := range dev {
		if !hasCategory(item, "dev") {
			t.Fatalf("item %s not in dev", item.ID)
		}
	}
	if got := s.Software("no-such-category", ""); len(got) != 0 {
		t.Fatalf("unknown category returned %d", len(got))
	}
	if got := s.Software("all", ""); len(got) != 22 {
		t.Fatalf("all category returned %d", len(got))
	}
	found := s.Software("", "  VISUAL studio  ")
	if len(found) == 0 || found[0].ID != "vscode" {
		t.Fatalf("search visual: %+v", found)
	}
	if got := s.Software("", strings.Repeat("x", 300)); len(got) != 0 {
		t.Fatalf("long search returned %d", len(got))
	}
}

func TestCRUDAndValidation(t *testing.T) {
	s := newTestStore(t)
	item := model.SoftwareItem{
		ID:              "test-tool",
		Name:            "Test Tool",
		Icon:            "/icons/test.png",
		Description:     "desc",
		FullDescription: "full",
		Category:        []string{"dev", "dev", "unknown"},
		Links:           []model.Link{{Label: "官网", URL: "https://example.com"}},
	}
	created, err := s.Create(item)
	if err != nil {
		t.Fatal(err)
	}
	if len(created.Category) != 1 || created.Category[0] != "dev" {
		t.Fatalf("normalized categories = %v", created.Category)
	}
	if _, err := s.Create(item); !errors.Is(err, ErrInvalid) {
		t.Fatalf("duplicate create: %v", err)
	}
	if _, ok := s.SoftwareByID("test-tool"); !ok {
		t.Fatal("created item not found")
	}

	updated, err := s.Update("test-tool", model.SoftwareItem{Name: "Renamed", Category: []string{"media"}})
	if err != nil {
		t.Fatal(err)
	}
	if updated.ID != "test-tool" || updated.Name != "Renamed" || len(updated.Category) != 1 || updated.Category[0] != "media" {
		t.Fatalf("updated = %+v", updated)
	}
	if updated.Links == nil || len(updated.Links) != 0 {
		t.Fatalf("links should be empty slice, got %#v", updated.Links)
	}

	if _, err := s.Update("missing", model.SoftwareItem{Name: "x"}); !errors.Is(err, ErrNotFound) {
		t.Fatalf("update missing: %v", err)
	}
	if _, err := s.Create(model.SoftwareItem{ID: "bad"}); !errors.Is(err, ErrInvalid) {
		t.Fatalf("missing name: %v", err)
	}
	if _, err := s.Create(model.SoftwareItem{ID: "bad", Name: "Bad", Links: []model.Link{{Label: "x"}}}); !errors.Is(err, ErrInvalid) {
		t.Fatalf("bad link: %v", err)
	}
	if _, err := s.Create(model.SoftwareItem{ID: "bad", Name: strings.Repeat("a", 201)}); !errors.Is(err, ErrInvalid) {
		t.Fatalf("long name: %v", err)
	}

	if err := s.Delete("test-tool"); err != nil {
		t.Fatal(err)
	}
	if _, ok := s.SoftwareByID("test-tool"); ok {
		t.Fatal("item still present after delete")
	}
	if err := s.Delete("test-tool"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("delete missing: %v", err)
	}
}
