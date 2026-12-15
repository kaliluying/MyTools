package api

import (
	"encoding/base64"
	"encoding/json"
	"errors"
	"io"
	"mime/multipart"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"mytools/internal/calculators"
	"mytools/internal/ffmpeg"
	"mytools/internal/hashutil"
	"mytools/internal/model"
	"mytools/internal/qr"
	"mytools/internal/store"
)

type Server struct {
	store  *store.Store
	static http.Handler
	cors   []string
}

func New(st *store.Store, static http.Handler) *Server {
	var origins []string
	for _, o := range strings.Split(os.Getenv("CORS_ALLOWED_ORIGINS"), ",") {
		o = strings.TrimSpace(o)
		if o != "" {
			origins = append(origins, o)
		}
	}
	return &Server{store: st, static: static, cors: origins}
}

func (s *Server) Handler() http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cross-Origin-Opener-Policy", "same-origin")
		w.Header().Set("Cross-Origin-Embedder-Policy", "require-corp")
		s.applyCORS(w, r)
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		if strings.HasPrefix(r.URL.Path, "/api/") || r.URL.Path == "/api" {
			s.serveAPI(w, r)
			return
		}
		if s.static != nil {
			s.static.ServeHTTP(w, r)
			return
		}
		http.NotFound(w, r)
	})
}

func (s *Server) applyCORS(w http.ResponseWriter, r *http.Request) {
	origin := r.Header.Get("Origin")
	if origin == "" {
		return
	}
	for _, allowed := range s.cors {
		if origin == allowed {
			w.Header().Set("Access-Control-Allow-Origin", origin)
			w.Header().Set("Vary", "Origin")
			w.Header().Set("Access-Control-Allow-Credentials", "true")
			w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
			w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
			return
		}
	}
}

func (s *Server) serveAPI(w http.ResponseWriter, r *http.Request) {
	path := strings.TrimPrefix(r.URL.Path, "/api")
	path = strings.TrimSuffix(path, "/")
	if path == "" {
		writeJSON(w, http.StatusOK, map[string]string{"name": "MyTools API", "status": "ok"})
		return
	}
	parts := strings.Split(strings.TrimPrefix(path, "/"), "/")
	switch parts[0] {
	case "health":
		writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
	case "categories":
		s.handleCategories(w, r, parts[1:])
	case "software":
		s.handleSoftware(w, r, parts[1:])
	case "hash":
		s.handleHash(w, r)
	case "qrcode":
		s.handleQRCode(w, r, parts[1:])
	case "calculators":
		s.handleCalculators(w, r, parts[1:])
	case "ffmpeg":
		s.handleFFmpeg(w, r, parts[1:])
	default:
		writeError(w, http.StatusNotFound, "Not found.")
	}
}

func (s *Server) handleCategories(w http.ResponseWriter, r *http.Request, rest []string) {
	if r.Method != http.MethodGet {
		methodNotAllowed(w)
		return
	}
	if len(rest) == 0 {
		s.writePaginated(w, r, s.store.Categories())
		return
	}
	c, ok := s.store.Category(rest[0])
	if !ok {
		writeError(w, http.StatusNotFound, "Not found.")
		return
	}
	writeJSON(w, http.StatusOK, c)
}

func (s *Server) handleSoftware(w http.ResponseWriter, r *http.Request, rest []string) {
	if len(rest) > 0 && rest[0] == "categories" {
		if r.Method != http.MethodGet {
			methodNotAllowed(w)
			return
		}
		writeJSON(w, http.StatusOK, s.store.Categories())
		return
	}
	if len(rest) == 0 {
		switch r.Method {
		case http.MethodGet:
			q := r.URL.Query()
			items := s.store.Software(q.Get("category"), q.Get("search"))
			s.writePaginated(w, r, items)
		case http.MethodPost:
			item, err := decodeSoftware(r.Body)
			if err != nil {
				writeError(w, http.StatusBadRequest, "invalid request body")
				return
			}
			created, err := s.store.Create(item)
			if errors.Is(err, store.ErrInvalid) {
				writeError(w, http.StatusBadRequest, "invalid software data")
				return
			}
			if err != nil {
				writeError(w, http.StatusInternalServerError, "failed to create software")
				return
			}
			writeJSON(w, http.StatusCreated, created)
		default:
			methodNotAllowed(w)
		}
		return
	}
	id := rest[0]
	switch r.Method {
	case http.MethodGet:
		item, ok := s.store.SoftwareByID(id)
		if !ok {
			writeError(w, http.StatusNotFound, "Not found.")
			return
		}
		writeJSON(w, http.StatusOK, item)
	case http.MethodPut, http.MethodPatch:
		existing, ok := s.store.SoftwareByID(id)
		if !ok {
			writeError(w, http.StatusNotFound, "Not found.")
			return
		}
		item, err := decodeSoftware(r.Body)
		if err != nil {
			writeError(w, http.StatusBadRequest, "invalid request body")
			return
		}
		if r.Method == http.MethodPatch {
			item = mergePatch(existing, item)
		}
		updated, err := s.store.Update(id, item)
		if errors.Is(err, store.ErrInvalid) {
			writeError(w, http.StatusBadRequest, "invalid software data")
			return
		}
		if err != nil {
			writeError(w, http.StatusInternalServerError, "failed to update software")
			return
		}
		writeJSON(w, http.StatusOK, updated)
	case http.MethodDelete:
		err := s.store.Delete(id)
		if errors.Is(err, store.ErrNotFound) {
			writeError(w, http.StatusNotFound, "Not found.")
			return
		}
		if err != nil {
			writeError(w, http.StatusInternalServerError, "failed to delete software")
			return
		}
		w.WriteHeader(http.StatusNoContent)
	default:
		methodNotAllowed(w)
	}
}

type softwareRequest struct {
	ID              string       `json:"id"`
	Name            string       `json:"name"`
	Icon            string       `json:"icon"`
	Description     string       `json:"description"`
	FullDescription *string      `json:"fullDescription"`
	FullDescSnake   *string      `json:"full_description"`
	Category        []string     `json:"category"`
	Links           []model.Link `json:"links"`
}

func decodeSoftware(body io.Reader) (model.SoftwareItem, error) {
	var req softwareRequest
	dec := json.NewDecoder(io.LimitReader(body, 1<<20))
	if err := dec.Decode(&req); err != nil {
		return model.SoftwareItem{}, err
	}
	full := ""
	if req.FullDescription != nil {
		full = *req.FullDescription
	} else if req.FullDescSnake != nil {
		full = *req.FullDescSnake
	}
	return model.SoftwareItem{
		ID:              req.ID,
		Name:            req.Name,
		Icon:            req.Icon,
		Description:     req.Description,
		FullDescription: full,
		Category:        req.Category,
		Links:           req.Links,
	}, nil
}

func mergePatch(existing, patch model.SoftwareItem) model.SoftwareItem {
	if patch.Name != "" {
		existing.Name = patch.Name
	}
	if patch.Icon != "" {
		existing.Icon = patch.Icon
	}
	if patch.Description != "" {
		existing.Description = patch.Description
	}
	if patch.FullDescription != "" {
		existing.FullDescription = patch.FullDescription
	}
	if patch.Category != nil {
		existing.Category = patch.Category
	}
	if patch.Links != nil {
		existing.Links = patch.Links
	}
	return existing
}

func (s *Server) writePaginated(w http.ResponseWriter, r *http.Request, items any) {
	raw, _ := json.Marshal(items)
	var rows []json.RawMessage
	_ = json.Unmarshal(raw, &rows)
	page := 1
	if p, err := strconv.Atoi(r.URL.Query().Get("page")); err == nil && p > 0 {
		page = p
	}
	const pageSize = 100
	total := len(rows)
	start := (page - 1) * pageSize
	if start > total {
		start = total
	}
	end := start + pageSize
	if end > total {
		end = total
	}
	result := rows[start:end]
	if result == nil {
		result = []json.RawMessage{}
	}
	var next, previous any
	if end < total {
		next = pageURL(r, page+1)
	}
	if page > 1 {
		previous = pageURL(r, page-1)
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"count":    total,
		"next":     next,
		"previous": previous,
		"results":  result,
	})
}

func pageURL(r *http.Request, page int) string {
	u := url.URL{Scheme: "http", Host: r.Host, Path: r.URL.Path}
	q := r.URL.Query()
	q.Set("page", strconv.Itoa(page))
	u.RawQuery = q.Encode()
	if r.TLS != nil {
		u.Scheme = "https"
	}
	return u.String()
}

func (s *Server) handleHash(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost && r.Method != http.MethodGet {
		methodNotAllowed(w)
		return
	}
	if r.Method == http.MethodGet {
		q := r.URL.Query()
		name, digest, err := hashutil.Reader(strings.NewReader(q.Get("text")), q.Get("algorithm"))
		if err != nil {
			writeError(w, http.StatusBadRequest, "unsupported algorithm")
			return
		}
		writeJSON(w, http.StatusOK, map[string]string{"algorithm": name, "hash": digest})
		return
	}
	ct := r.Header.Get("Content-Type")
	if strings.HasPrefix(ct, "multipart/form-data") {
		if err := r.ParseMultipartForm(32 << 20); err != nil {
			writeError(w, http.StatusBadRequest, "invalid multipart form")
			return
		}
		alg := r.FormValue("algorithm")
		var reader io.Reader = strings.NewReader(r.FormValue("text"))
		if file, _, err := r.FormFile("file"); err == nil {
			defer file.Close()
			reader = file
		}
		name, digest, err := hashutil.Reader(reader, alg)
		if err != nil {
			writeError(w, http.StatusBadRequest, "unsupported algorithm")
			return
		}
		writeJSON(w, http.StatusOK, map[string]string{"algorithm": name, "hash": digest})
		return
	}
	var req struct {
		Algorithm  string  `json:"algorithm"`
		Text       *string `json:"text"`
		DataBase64 string  `json:"dataBase64"`
	}
	dec := json.NewDecoder(io.LimitReader(r.Body, 64<<20))
	if err := dec.Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request body")
		return
	}
	var reader io.Reader
	if req.DataBase64 != "" {
		data, err := base64.StdEncoding.DecodeString(req.DataBase64)
		if err != nil {
			writeError(w, http.StatusBadRequest, "invalid base64 data")
			return
		}
		reader = strings.NewReader(string(data))
	} else if req.Text != nil {
		reader = strings.NewReader(*req.Text)
	} else {
		writeError(w, http.StatusBadRequest, "text or dataBase64 is required")
		return
	}
	name, digest, err := hashutil.Reader(reader, req.Algorithm)
	if err != nil {
		writeError(w, http.StatusBadRequest, "unsupported algorithm")
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"algorithm": name, "hash": digest})
}

func (s *Server) handleQRCode(w http.ResponseWriter, r *http.Request, rest []string) {
	if len(rest) == 0 {
		writeError(w, http.StatusNotFound, "Not found.")
		return
	}
	switch rest[0] {
	case "generate":
		s.handleQRGenerate(w, r)
	case "decode":
		s.handleQRDecode(w, r)
	default:
		writeError(w, http.StatusNotFound, "Not found.")
	}
}

func (s *Server) handleQRGenerate(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost && r.Method != http.MethodGet {
		methodNotAllowed(w)
		return
	}
	text := ""
	size := 256
	if r.Method == http.MethodGet {
		text = r.URL.Query().Get("text")
		if v := r.URL.Query().Get("size"); v != "" {
			if n, err := strconv.Atoi(v); err == nil {
				size = n
			}
		}
	} else {
		var req struct {
			Text string `json:"text"`
			Size int    `json:"size"`
		}
		if err := json.NewDecoder(io.LimitReader(r.Body, 1<<20)).Decode(&req); err != nil {
			writeError(w, http.StatusBadRequest, "invalid request body")
			return
		}
		text = req.Text
		if req.Size != 0 {
			size = req.Size
		}
	}
	png, err := qr.Generate(text, size)
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	if r.URL.Query().Get("format") == "png" || r.URL.Query().Get("raw") == "1" {
		w.Header().Set("Content-Type", "image/png")
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write(png)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"text":    text,
		"size":    size,
		"dataUrl": "data:image/png;base64," + base64.StdEncoding.EncodeToString(png),
	})
}

func (s *Server) handleQRDecode(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		methodNotAllowed(w)
		return
	}
	var data []byte
	ct := r.Header.Get("Content-Type")
	if strings.HasPrefix(ct, "multipart/form-data") {
		if err := r.ParseMultipartForm(32 << 20); err != nil {
			writeError(w, http.StatusBadRequest, "invalid multipart form")
			return
		}
		file, _, err := r.FormFile("file")
		if err != nil {
			writeError(w, http.StatusBadRequest, "file is required")
			return
		}
		defer file.Close()
		data, err = io.ReadAll(io.LimitReader(file, 20<<20))
		if err != nil {
			writeError(w, http.StatusBadRequest, "failed to read file")
			return
		}
	} else {
		var req struct {
			ImageBase64 string `json:"imageBase64"`
			DataURL     string `json:"dataUrl"`
		}
		if err := json.NewDecoder(io.LimitReader(r.Body, 30<<20)).Decode(&req); err != nil {
			writeError(w, http.StatusBadRequest, "invalid request body")
			return
		}
		raw := req.ImageBase64
		if raw == "" && req.DataURL != "" {
			if i := strings.Index(req.DataURL, ","); i >= 0 {
				raw = req.DataURL[i+1:]
			}
		}
		if raw == "" {
			writeError(w, http.StatusBadRequest, "imageBase64 or dataUrl is required")
			return
		}
		var err error
		data, err = base64.StdEncoding.DecodeString(raw)
		if err != nil {
			writeError(w, http.StatusBadRequest, "invalid base64 image")
			return
		}
	}
	text, err := qr.Decode(data)
	if errors.Is(err, qr.ErrNotFound) {
		writeError(w, http.StatusUnprocessableEntity, "qr code not found")
		return
	}
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid image")
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"text": text})
}

func (s *Server) handleCalculators(w http.ResponseWriter, r *http.Request, rest []string) {
	if r.Method != http.MethodPost {
		methodNotAllowed(w)
		return
	}
	if len(rest) != 1 {
		writeError(w, http.StatusNotFound, "Not found.")
		return
	}
	switch rest[0] {
	case "retirement":
		var in calculators.RetirementInput
		if err := decodeJSON(r, &in); err != nil {
			writeError(w, http.StatusBadRequest, "invalid request body")
			return
		}
		out, err := calculators.Retirement(in)
		if err != nil {
			writeError(w, http.StatusBadRequest, "invalid input")
			return
		}
		writeJSON(w, http.StatusOK, out)
	case "health":
		var in calculators.HealthInput
		if err := decodeJSON(r, &in); err != nil {
			writeError(w, http.StatusBadRequest, "invalid request body")
			return
		}
		out, err := calculators.Health(in)
		if err != nil {
			writeError(w, http.StatusBadRequest, "invalid input")
			return
		}
		writeJSON(w, http.StatusOK, out)
	case "asset-allocation":
		var in calculators.AssetInput
		if err := decodeJSON(r, &in); err != nil {
			writeError(w, http.StatusBadRequest, "invalid request body")
			return
		}
		out, err := calculators.AssetAllocation(in)
		if err != nil {
			writeError(w, http.StatusBadRequest, "invalid input")
			return
		}
		writeJSON(w, http.StatusOK, out)
	default:
		writeError(w, http.StatusNotFound, "Not found.")
	}
}

func (s *Server) handleFFmpeg(w http.ResponseWriter, r *http.Request, rest []string) {
	if len(rest) != 1 || rest[0] != "merge" {
		writeError(w, http.StatusNotFound, "Not found.")
		return
	}
	if r.Method != http.MethodPost {
		methodNotAllowed(w)
		return
	}
	if !ffmpeg.Available() {
		writeError(w, http.StatusServiceUnavailable, "ffmpeg is not installed")
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, 512<<20)
	if err := r.ParseMultipartForm(32 << 20); err != nil {
		writeError(w, http.StatusBadRequest, "invalid multipart form")
		return
	}
	video, vh, err := r.FormFile("video")
	if err != nil {
		writeError(w, http.StatusBadRequest, "video file is required")
		return
	}
	defer video.Close()
	audio, ah, err := r.FormFile("audio")
	if err != nil {
		writeError(w, http.StatusBadRequest, "audio file is required")
		return
	}
	defer audio.Close()
	if vh.Size == 0 || ah.Size == 0 {
		writeError(w, http.StatusBadRequest, "video and audio files must not be empty")
		return
	}

	dir, err := os.MkdirTemp("", "mytools-merge-*")
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to create temp dir")
		return
	}
	defer os.RemoveAll(dir)

	videoPath := filepath.Join(dir, "input_video"+safeExt(vh.Filename))
	audioPath := filepath.Join(dir, "input_audio"+safeExt(ah.Filename))
	outputPath := filepath.Join(dir, "output.mp4")
	if err := writeTempFile(videoPath, video); err != nil {
		writeError(w, http.StatusInternalServerError, "failed to save video")
		return
	}
	if err := writeTempFile(audioPath, audio); err != nil {
		writeError(w, http.StatusInternalServerError, "failed to save audio")
		return
	}
	if err := ffmpeg.Merge(r.Context(), ffmpeg.Options{
		VideoPath:  videoPath,
		AudioPath:  audioPath,
		OutputPath: outputPath,
		Timeout:    5 * time.Minute,
	}); err != nil {
		if errors.Is(err, ffmpeg.ErrUnavailable) {
			writeError(w, http.StatusServiceUnavailable, "ffmpeg is not installed")
			return
		}
		writeError(w, http.StatusUnprocessableEntity, "ffmpeg merge failed")
		return
	}
	out, err := os.Open(outputPath)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "failed to read output")
		return
	}
	defer out.Close()
	w.Header().Set("Content-Type", "video/mp4")
	w.Header().Set("Content-Disposition", `attachment; filename="merged.mp4"`)
	w.WriteHeader(http.StatusOK)
	_, _ = io.Copy(w, out)
}

func safeExt(name string) string {
	ext := strings.ToLower(filepath.Ext(name))
	if len(ext) < 2 || len(ext) > 6 {
		return ".bin"
	}
	for _, r := range ext[1:] {
		if !(r >= 'a' && r <= 'z') && !(r >= '0' && r <= '9') {
			return ".bin"
		}
	}
	return ext
}

func writeTempFile(path string, src multipart.File) error {
	f, err := os.Create(path)
	if err != nil {
		return err
	}
	defer f.Close()
	_, err = io.Copy(f, src)
	return err
}

func decodeJSON(r *http.Request, dst any) error {
	dec := json.NewDecoder(io.LimitReader(r.Body, 1<<20))
	return dec.Decode(dst)
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func writeError(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"detail": msg})
}

func methodNotAllowed(w http.ResponseWriter) {
	writeError(w, http.StatusMethodNotAllowed, "Method not allowed.")
}
