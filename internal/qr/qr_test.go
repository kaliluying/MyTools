package qr

import (
	"bytes"
	"errors"
	"image"
	"image/color"
	"image/png"
	"strings"
	"testing"
)

func TestGenerateDecodeRoundTrip(t *testing.T) {
	for _, text := range []string{"hello world", "https://example.com/path?a=1", "中文二维码测试"} {
		pngData, err := Generate(text, 256)
		if err != nil {
			t.Fatalf("generate %q: %v", text, err)
		}
		if !bytes.HasPrefix(pngData, []byte{0x89, 'P', 'N', 'G'}) {
			t.Fatalf("not a PNG")
		}
		got, err := Decode(pngData)
		if err != nil {
			t.Fatalf("decode %q: %v", text, err)
		}
		if got != text {
			t.Fatalf("decoded %q, want %q", got, text)
		}
	}
}

func TestGenerateValidation(t *testing.T) {
	if _, err := Generate("", 256); !errors.Is(err, ErrEmptyText) {
		t.Fatalf("empty text: %v", err)
	}
	if _, err := Generate(strings.Repeat("a", MaxTextLength+1), 256); !errors.Is(err, ErrTextTooLong) {
		t.Fatalf("long text: %v", err)
	}
	if _, err := Generate("x", 63); !errors.Is(err, ErrInvalidSize) {
		t.Fatalf("small size: %v", err)
	}
	if _, err := Generate("x", 2049); !errors.Is(err, ErrInvalidSize) {
		t.Fatalf("large size: %v", err)
	}
	if _, err := Generate("x", 0); err != nil {
		t.Fatalf("default size: %v", err)
	}
}

func TestDecodeErrors(t *testing.T) {
	if _, err := Decode([]byte("not an image")); err == nil {
		t.Fatal("expected error for invalid image")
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
	if _, err := Decode(buf.Bytes()); !errors.Is(err, ErrNotFound) {
		t.Fatalf("blank image: %v", err)
	}
}
