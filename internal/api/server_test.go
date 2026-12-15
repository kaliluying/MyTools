package api

import (
	"bytes"
	"encoding/json"
	"image"
	"image/color"
	"image/png"
	"io"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"

	"mytools/internal/ffmpeg"
	"mytools/internal/model"
	"mytools/internal/qr"
	"mytools/internal/store"
)

func newTestHandler(t *testing.T) http.Handler {
	t.Helper()
	st, err := store.New()
	if err != nil {
		t.Fatal(err)
	}
	return New(st, nil).Handler()
}

func doRequest(t *testing.T, h http.Handler, method, target string, body io.Reader, contentType string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(method, target, body)
	if contentType != "" {
		req.Header.Set("Content-Type", contentType)
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec
}

func jsonBody(t *testing.T, v any) io.Reader {
	t.Helper()
	b, err := json.Marshal(v)
	if err != nil {
		t.Fatal(err)
	}
	return bytes.NewReader(b)
}

func multipartBody(t *testing.T, fields map[string]string, files map[string][]byte) (io.Reader, string) {
	t.Helper()
	var buf bytes.Buffer
	w := multipart.NewWriter(&buf)
	for k, v := range fields {
		if err := w.WriteField(k, v); err != nil {
			t.Fatal(err)
		}
	}
	for name, data := range files {
		fw, err := w.CreateFormFile(name, name+".bin")
		if err != nil {
			t.Fatal(err)
		}
		if _, err := fw.Write(data); err != nil {
			t.Fatal(err)
		}
	}
	if err := w.Close(); err != nil {
		t.Fatal(err)
	}
	return &buf, w.FormDataContentType()
}

type softwarePage struct {
	Count    int                  `json:"count"`
	Next     *string              `json:"next"`
	Previous *string              `json:"previous"`
	Results  []model.SoftwareItem `json:"results"`
}

func TestHeadersAndCORS(t *testing.T) {
	t.Setenv("CORS_ALLOWED_ORIGINS", "http://allowed.example")
	h := newTestHandler(t)
	req := httptest.NewRequest(http.MethodGet, "/api/health", nil)
	req.Header.Set("Origin", "http://allowed.example")
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d", rec.Code)
	}
	if rec.Header().Get("Cross-Origin-Opener-Policy") != "same-origin" || rec.Header().Get("Cross-Origin-Embedder-Policy") != "require-corp" {
		t.Fatalf("missing COOP/COEP: %v", rec.Header())
	}
	if rec.Header().Get("Access-Control-Allow-Origin") != "http://allowed.example" {
		t.Fatalf("missing CORS header: %v", rec.Header())
	}

	req = httptest.NewRequest(http.MethodGet, "/api/health", nil)
	req.Header.Set("Origin", "http://denied.example")
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Header().Get("Access-Control-Allow-Origin") != "" {
		t.Fatalf("unexpected CORS header for denied origin")
	}
}

func TestSoftwareListAndCategories(t *testing.T) {
	h := newTestHandler(t)

	rec := doRequest(t, h, http.MethodGet, "/api/software/", nil, "")
	if rec.Code != http.StatusOK {
		t.Fatalf("list status = %d body=%s", rec.Code, rec.Body.String())
	}
	var page softwarePage
	if err := json.Unmarshal(rec.Body.Bytes(), &page); err != nil {
		t.Fatal(err)
	}
	if page.Count != 22 || len(page.Results) != 22 || page.Next != nil || page.Previous != nil {
		t.Fatalf("unexpected page: %+v", page)
	}

	rec = doRequest(t, h, http.MethodGet, "/api/software/?category=dev", nil, "")
	if err := json.Unmarshal(rec.Body.Bytes(), &page); err != nil {
		t.Fatal(err)
	}
	if page.Count == 0 {
		t.Fatal("expected dev software")
	}
	for _, item := range page.Results {
		found := false
		for _, c := range item.Category {
			if c == "dev" {
				found = true
			}
		}
		if !found {
			t.Fatalf("item %s missing dev category", item.ID)
		}
	}

	rec = doRequest(t, h, http.MethodGet, "/api/software/?category=unknown", nil, "")
	if err := json.Unmarshal(rec.Body.Bytes(), &page); err != nil {
		t.Fatal(err)
	}
	if page.Count != 0 || page.Results == nil || len(page.Results) != 0 {
		t.Fatalf("unknown category page: %+v", page)
	}

	rec = doRequest(t, h, http.MethodGet, "/api/software/?search=visual", nil, "")
	if err := json.Unmarshal(rec.Body.Bytes(), &page); err != nil {
		t.Fatal(err)
	}
	if page.Count == 0 || page.Results[0].ID != "vscode" {
		t.Fatalf("search results: %+v", page)
	}

	rec = doRequest(t, h, http.MethodGet, "/api/software/?page=2", nil, "")
	if rec.Code != http.StatusOK {
		t.Fatalf("page 2 status = %d", rec.Code)
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &page); err != nil {
		t.Fatal(err)
	}
	if len(page.Results) != 0 || page.Previous == nil {
		t.Fatalf("page 2: %+v", page)
	}

	rec = doRequest(t, h, http.MethodGet, "/api/categories/", nil, "")
	var catPage struct {
		Count   int              `json:"count"`
		Results []model.Category `json:"results"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &catPage); err != nil {
		t.Fatal(err)
	}
	if catPage.Count != 9 || len(catPage.Results) != 9 {
		t.Fatalf("categories page: %+v", catPage)
	}

	rec = doRequest(t, h, http.MethodGet, "/api/software/categories/", nil, "")
	var cats []model.Category
	if err := json.Unmarshal(rec.Body.Bytes(), &cats); err != nil {
		t.Fatal(err)
	}
	if len(cats) != 9 {
		t.Fatalf("software categories = %d", len(cats))
	}

	rec = doRequest(t, h, http.MethodGet, "/api/software/vscode", nil, "")
	if rec.Code != http.StatusOK {
		t.Fatalf("detail status = %d", rec.Code)
	}
	var item model.SoftwareItem
	if err := json.Unmarshal(rec.Body.Bytes(), &item); err != nil {
		t.Fatal(err)
	}
	if item.ID != "vscode" || item.Name != "Visual Studio Code" {
		t.Fatalf("detail = %+v", item)
	}
	if rec := doRequest(t, h, http.MethodGet, "/api/software/missing", nil, ""); rec.Code != http.StatusNotFound {
		t.Fatalf("missing detail status = %d", rec.Code)
	}
}

func TestSoftwareCRUD(t *testing.T) {
	h := newTestHandler(t)
	create := map[string]any{
		"id":              "api-tool",
		"name":            "API Tool",
		"icon":            "/icons/api.png",
		"description":     "desc",
		"fullDescription": "full desc",
		"category":        []string{"dev"},
		"links":           []map[string]string{{"label": "官网", "url": "https://example.com"}},
	}
	rec := doRequest(t, h, http.MethodPost, "/api/software/", jsonBody(t, create), "application/json")
	if rec.Code != http.StatusCreated {
		t.Fatalf("create status = %d body=%s", rec.Code, rec.Body.String())
	}
	var item model.SoftwareItem
	if err := json.Unmarshal(rec.Body.Bytes(), &item); err != nil {
		t.Fatal(err)
	}
	if item.ID != "api-tool" || item.FullDescription != "full desc" {
		t.Fatalf("created = %+v", item)
	}

	rec = doRequest(t, h, http.MethodPost, "/api/software/", jsonBody(t, create), "application/json")
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("duplicate create status = %d", rec.Code)
	}

	rec = doRequest(t, h, http.MethodPatch, "/api/software/api-tool", jsonBody(t, map[string]any{"name": "Patched"}), "application/json")
	if rec.Code != http.StatusOK {
		t.Fatalf("patch status = %d body=%s", rec.Code, rec.Body.String())
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &item); err != nil {
		t.Fatal(err)
	}
	if item.ID != "api-tool" || item.Name != "Patched" || item.Description != "desc" {
		t.Fatalf("patched = %+v", item)
	}

	put := map[string]any{
		"name":            "Put Tool",
		"description":     "new desc",
		"fullDescription": "new full",
		"category":        []string{"media"},
		"links":           []map[string]string{},
	}
	rec = doRequest(t, h, http.MethodPut, "/api/software/api-tool", jsonBody(t, put), "application/json")
	if rec.Code != http.StatusOK {
		t.Fatalf("put status = %d body=%s", rec.Code, rec.Body.String())
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &item); err != nil {
		t.Fatal(err)
	}
	if item.ID != "api-tool" || item.Name != "Put Tool" || len(item.Category) != 1 || item.Category[0] != "media" {
		t.Fatalf("put item = %+v", item)
	}

	rec = doRequest(t, h, http.MethodPost, "/api/software/", jsonBody(t, map[string]any{"id": "bad"}), "application/json")
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("invalid create status = %d", rec.Code)
	}
	rec = doRequest(t, h, http.MethodPost, "/api/software/", jsonBody(t, map[string]any{
		"id": "bad2", "name": "Bad", "links": []map[string]string{{"label": "x"}},
	}), "application/json")
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("invalid link create status = %d", rec.Code)
	}
	rec = doRequest(t, h, http.MethodPost, "/api/software/", strings.NewReader("{"), "application/json")
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("bad json status = %d", rec.Code)
	}

	rec = doRequest(t, h, http.MethodDelete, "/api/software/api-tool", nil, "")
	if rec.Code != http.StatusNoContent {
		t.Fatalf("delete status = %d", rec.Code)
	}
	if rec := doRequest(t, h, http.MethodGet, "/api/software/api-tool", nil, ""); rec.Code != http.StatusNotFound {
		t.Fatalf("deleted item status = %d", rec.Code)
	}
	if rec := doRequest(t, h, http.MethodDelete, "/api/software/api-tool", nil, ""); rec.Code != http.StatusNotFound {
		t.Fatalf("delete missing status = %d", rec.Code)
	}
	if rec := doRequest(t, h, http.MethodPut, "/api/software/missing", jsonBody(t, put), "application/json"); rec.Code != http.StatusNotFound {
		t.Fatalf("put missing status = %d", rec.Code)
	}
}

func TestHashEndpoint(t *testing.T) {
	h := newTestHandler(t)
	const sha256ABC = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"

	rec := doRequest(t, h, http.MethodPost, "/api/hash", jsonBody(t, map[string]any{"text": "abc", "algorithm": "SHA-256"}), "application/json")
	if rec.Code != http.StatusOK {
		t.Fatalf("hash post status = %d body=%s", rec.Code, rec.Body.String())
	}
	var res struct {
		Algorithm string `json:"algorithm"`
		Hash      string `json:"hash"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &res); err != nil {
		t.Fatal(err)
	}
	if res.Algorithm != "SHA-256" || res.Hash != sha256ABC {
		t.Fatalf("hash post = %+v", res)
	}

	rec = doRequest(t, h, http.MethodGet, "/api/hash?text=abc&algorithm=sha1", nil, "")
	if rec.Code != http.StatusOK {
		t.Fatalf("hash get status = %d", rec.Code)
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &res); err != nil {
		t.Fatal(err)
	}
	if res.Algorithm != "SHA-1" || res.Hash != "a9993e364706816aba3e25717850c26c9cd0d89d" {
		t.Fatalf("hash get = %+v", res)
	}

	body, ct := multipartBody(t, map[string]string{"algorithm": "sha256"}, map[string][]byte{"file": []byte("abc")})
	rec = doRequest(t, h, http.MethodPost, "/api/hash", body, ct)
	if rec.Code != http.StatusOK {
		t.Fatalf("hash multipart status = %d body=%s", rec.Code, rec.Body.String())
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &res); err != nil {
		t.Fatal(err)
	}
	if res.Hash != sha256ABC {
		t.Fatalf("hash multipart = %+v", res)
	}

	if rec := doRequest(t, h, http.MethodPost, "/api/hash", jsonBody(t, map[string]any{"text": "abc", "algorithm": "md5"}), "application/json"); rec.Code != http.StatusBadRequest {
		t.Fatalf("unsupported algorithm status = %d", rec.Code)
	}
	if rec := doRequest(t, h, http.MethodPost, "/api/hash", jsonBody(t, map[string]any{}), "application/json"); rec.Code != http.StatusBadRequest {
		t.Fatalf("missing text status = %d", rec.Code)
	}
	if rec := doRequest(t, h, http.MethodPost, "/api/hash", jsonBody(t, map[string]any{"dataBase64": "!!!"}), "application/json"); rec.Code != http.StatusBadRequest {
		t.Fatalf("bad base64 status = %d", rec.Code)
	}
	if rec := doRequest(t, h, http.MethodPost, "/api/hash", jsonBody(t, map[string]any{"dataBase64": "YWJj"}), "application/json"); rec.Code != http.StatusOK {
		t.Fatalf("base64 hash status = %d body=%s", rec.Code, rec.Body.String())
	}
}

func TestQRCodeEndpoint(t *testing.T) {
	h := newTestHandler(t)
	rec := doRequest(t, h, http.MethodPost, "/api/qrcode/generate", jsonBody(t, map[string]any{"text": "https://example.com/中文", "size": 256}), "application/json")
	if rec.Code != http.StatusOK {
		t.Fatalf("generate status = %d body=%s", rec.Code, rec.Body.String())
	}
	var gen struct {
		Text    string `json:"text"`
		Size    int    `json:"size"`
		DataURL string `json:"dataUrl"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &gen); err != nil {
		t.Fatal(err)
	}
	if gen.Text != "https://example.com/中文" || gen.Size != 256 || !strings.HasPrefix(gen.DataURL, "data:image/png;base64,") {
		t.Fatalf("generate = %+v", gen)
	}

	rec = doRequest(t, h, http.MethodPost, "/api/qrcode/decode", jsonBody(t, map[string]any{"dataUrl": gen.DataURL}), "application/json")
	if rec.Code != http.StatusOK {
		t.Fatalf("decode json status = %d body=%s", rec.Code, rec.Body.String())
	}
	var decoded struct {
		Text string `json:"text"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &decoded); err != nil {
		t.Fatal(err)
	}
	if decoded.Text != gen.Text {
		t.Fatalf("decoded = %q, want %q", decoded.Text, gen.Text)
	}

	rec = doRequest(t, h, http.MethodPost, "/api/qrcode/generate?format=png", jsonBody(t, map[string]any{"text": "raw"}), "application/json")
	if rec.Code != http.StatusOK || rec.Header().Get("Content-Type") != "image/png" {
		t.Fatalf("generate raw status = %d ct=%s", rec.Code, rec.Header().Get("Content-Type"))
	}
	pngData, err := qr.Generate("multipart", 256)
	if err != nil {
		t.Fatal(err)
	}
	body, ct := multipartBody(t, nil, map[string][]byte{"file": pngData})
	rec = doRequest(t, h, http.MethodPost, "/api/qrcode/decode", body, ct)
	if rec.Code != http.StatusOK {
		t.Fatalf("decode multipart status = %d body=%s", rec.Code, rec.Body.String())
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &decoded); err != nil {
		t.Fatal(err)
	}
	if decoded.Text != "multipart" {
		t.Fatalf("decoded multipart = %q", decoded.Text)
	}

	rec = doRequest(t, h, http.MethodGet, "/api/qrcode/generate?text=hello&size=128", nil, "")
	if rec.Code != http.StatusOK {
		t.Fatalf("generate get status = %d", rec.Code)
	}

	if rec := doRequest(t, h, http.MethodPost, "/api/qrcode/generate", jsonBody(t, map[string]any{"text": ""}), "application/json"); rec.Code != http.StatusBadRequest {
		t.Fatalf("empty text status = %d", rec.Code)
	}
	if rec := doRequest(t, h, http.MethodPost, "/api/qrcode/generate", jsonBody(t, map[string]any{"text": "x", "size": 10}), "application/json"); rec.Code != http.StatusBadRequest {
		t.Fatalf("bad size status = %d", rec.Code)
	}
	if rec := doRequest(t, h, http.MethodPost, "/api/qrcode/decode", jsonBody(t, map[string]any{"imageBase64": "aGVsbG8="}), "application/json"); rec.Code != http.StatusBadRequest {
		t.Fatalf("invalid image status = %d", rec.Code)
	}

	blank := image.NewRGBA(image.Rect(0, 0, 64, 64))
	for y := 0; y < 64; y++ {
		for x := 0; x < 64; x++ {
			blank.Set(x, y, color.White)
		}
	}
	var buf bytes.Buffer
	if err := png.Encode(&buf, blank); err != nil {
		t.Fatal(err)
	}
	body, ct = multipartBody(t, nil, map[string][]byte{"file": buf.Bytes()})
	if rec := doRequest(t, h, http.MethodPost, "/api/qrcode/decode", body, ct); rec.Code != http.StatusUnprocessableEntity {
		t.Fatalf("blank image status = %d body=%s", rec.Code, rec.Body.String())
	}
}

func TestCalculatorEndpoints(t *testing.T) {
	h := newTestHandler(t)

	retirement := map[string]any{
		"expenses":       map[string]float64{"food": 1000},
		"returnRate":     0,
		"withdrawalRate": 4,
		"annualIncome":   0,
	}
	rec := doRequest(t, h, http.MethodPost, "/api/calculators/retirement", jsonBody(t, retirement), "application/json")
	if rec.Code != http.StatusOK {
		t.Fatalf("retirement status = %d body=%s", rec.Code, rec.Body.String())
	}
	var ret struct {
		FireAmount   float64 `json:"fireAmount"`
		YearsToSpend float64 `json:"yearsToSpend"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &ret); err != nil {
		t.Fatal(err)
	}
	if ret.FireAmount != 25000 || ret.YearsToSpend != 25 {
		t.Fatalf("retirement = %+v", ret)
	}

	health := map[string]any{"gender": "male", "age": 30, "height": 175, "weight": 70, "activityLevel": "moderate"}
	rec = doRequest(t, h, http.MethodPost, "/api/calculators/health", jsonBody(t, health), "application/json")
	if rec.Code != http.StatusOK {
		t.Fatalf("health status = %d body=%s", rec.Code, rec.Body.String())
	}
	var healthRes struct {
		BMICategory struct {
			Text string `json:"text"`
		} `json:"bmiCategory"`
		BMR float64 `json:"bmr"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &healthRes); err != nil {
		t.Fatal(err)
	}
	if healthRes.BMICategory.Text != "正常" || healthRes.BMR != 1648.75 {
		t.Fatalf("health = %+v", healthRes)
	}

	asset := map[string]any{"totalAmount": 10000}
	rec = doRequest(t, h, http.MethodPost, "/api/calculators/asset-allocation", jsonBody(t, asset), "application/json")
	if rec.Code != http.StatusOK {
		t.Fatalf("asset status = %d body=%s", rec.Code, rec.Body.String())
	}
	var assetRes struct {
		TotalAllocated float64 `json:"totalAllocated"`
		Allocations    []any   `json:"allocations"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &assetRes); err != nil {
		t.Fatal(err)
	}
	if assetRes.TotalAllocated != 10000 || len(assetRes.Allocations) != 4 {
		t.Fatalf("asset = %+v", assetRes)
	}

	invalid := []struct {
		path string
		body map[string]any
	}{
		{"/api/calculators/retirement", map[string]any{"returnRate": 101}},
		{"/api/calculators/health", map[string]any{"gender": "other", "age": 1, "height": 1, "weight": 1}},
		{"/api/calculators/asset-allocation", map[string]any{"totalAmount": -1}},
	}
	for _, tc := range invalid {
		if rec := doRequest(t, h, http.MethodPost, tc.path, jsonBody(t, tc.body), "application/json"); rec.Code != http.StatusBadRequest {
			t.Errorf("%s invalid status = %d", tc.path, rec.Code)
		}
	}
	if rec := doRequest(t, h, http.MethodPost, "/api/calculators/health", strings.NewReader("{"), "application/json"); rec.Code != http.StatusBadRequest {
		t.Fatalf("bad json status = %d", rec.Code)
	}
	if rec := doRequest(t, h, http.MethodGet, "/api/calculators/health", nil, ""); rec.Code != http.StatusMethodNotAllowed {
		t.Fatalf("get calculator status = %d", rec.Code)
	}
	if rec := doRequest(t, h, http.MethodPost, "/api/calculators/unknown", jsonBody(t, map[string]any{}), "application/json"); rec.Code != http.StatusNotFound {
		t.Fatalf("unknown calculator status = %d", rec.Code)
	}
}

func TestFFmpegMergeValidation(t *testing.T) {
	h := newTestHandler(t)

	if rec := doRequest(t, h, http.MethodGet, "/api/ffmpeg/merge", nil, ""); rec.Code != http.StatusMethodNotAllowed {
		t.Fatalf("get merge status = %d", rec.Code)
	}
	if rec := doRequest(t, h, http.MethodPost, "/api/ffmpeg/merge", jsonBody(t, map[string]any{}), "application/json"); rec.Code != http.StatusBadRequest {
		t.Fatalf("json merge status = %d", rec.Code)
	}
	body, ct := multipartBody(t, nil, map[string][]byte{"video": []byte("x")})
	if rec := doRequest(t, h, http.MethodPost, "/api/ffmpeg/merge", body, ct); rec.Code != http.StatusBadRequest {
		t.Fatalf("missing audio status = %d", rec.Code)
	}
	body, ct = multipartBody(t, nil, map[string][]byte{"audio": []byte("x")})
	if rec := doRequest(t, h, http.MethodPost, "/api/ffmpeg/merge", body, ct); rec.Code != http.StatusBadRequest {
		t.Fatalf("missing video status = %d", rec.Code)
	}
	body, ct = multipartBody(t, nil, map[string][]byte{"video": {}, "audio": {}})
	if rec := doRequest(t, h, http.MethodPost, "/api/ffmpeg/merge", body, ct); rec.Code != http.StatusBadRequest {
		t.Fatalf("empty files status = %d", rec.Code)
	}

	t.Setenv("PATH", t.TempDir())
	body, ct = multipartBody(t, nil, map[string][]byte{"video": []byte("x"), "audio": []byte("y")})
	if rec := doRequest(t, h, http.MethodPost, "/api/ffmpeg/merge", body, ct); rec.Code != http.StatusServiceUnavailable {
		t.Fatalf("unavailable ffmpeg status = %d", rec.Code)
	}
}

func TestFFmpegMergeIntegration(t *testing.T) {
	if !ffmpeg.Available() {
		t.Skip("ffmpeg not installed")
	}
	h := newTestHandler(t)
	dir := t.TempDir()
	videoPath := filepath.Join(dir, "video.mp4")
	audioPath := filepath.Join(dir, "audio.wav")
	runFFmpeg := func(args ...string) {
		t.Helper()
		cmd := exec.Command("ffmpeg", append([]string{"-y", "-hide_banner", "-loglevel", "error"}, args...)...)
		if out, err := cmd.CombinedOutput(); err != nil {
			t.Fatalf("ffmpeg %v: %v %s", args, err, out)
		}
	}
	runFFmpeg("-f", "lavfi", "-i", "testsrc=duration=1:size=128x96:rate=10", "-c:v", "mpeg4", "-pix_fmt", "yuv420p", videoPath)
	runFFmpeg("-f", "lavfi", "-i", "sine=frequency=440:duration=1", "-c:a", "pcm_s16le", audioPath)
	video, err := os.ReadFile(videoPath)
	if err != nil {
		t.Fatal(err)
	}
	audio, err := os.ReadFile(audioPath)
	if err != nil {
		t.Fatal(err)
	}
	body, ct := multipartBody(t, nil, map[string][]byte{"video": video, "audio": audio})
	rec := doRequest(t, h, http.MethodPost, "/api/ffmpeg/merge", body, ct)
	if rec.Code != http.StatusOK {
		t.Fatalf("merge status = %d body=%s", rec.Code, rec.Body.String())
	}
	if rec.Header().Get("Content-Type") != "video/mp4" {
		t.Fatalf("content type = %s", rec.Header().Get("Content-Type"))
	}
	if rec.Body.Len() < 1000 {
		t.Fatalf("output too small: %d", rec.Body.Len())
	}
	outPath := filepath.Join(dir, "merged.mp4")
	if err := os.WriteFile(outPath, rec.Body.Bytes(), 0o600); err != nil {
		t.Fatal(err)
	}
	runFFmpeg("-i", outPath, "-f", "null", "-")
}
