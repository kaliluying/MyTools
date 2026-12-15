package hashutil

import (
	"errors"
	"strings"
	"testing"
)

func TestBytesKnownVectors(t *testing.T) {
	cases := []struct {
		algorithm string
		name      string
		want      string
	}{
		{"sha1", "SHA-1", "a9993e364706816aba3e25717850c26c9cd0d89d"},
		{"SHA-256", "SHA-256", "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"},
		{"sha384", "SHA-384", "cb00753f45a35e8bb5a03d699ac65007272c32ab0eded1631a8b605a43ff5bed8086072ba1e7cc2358baeca134c825a7"},
		{"SHA-512", "SHA-512", "ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f"},
		{"", "SHA-256", "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"},
	}
	for _, tc := range cases {
		name, got, err := Bytes([]byte("abc"), tc.algorithm)
		if err != nil {
			t.Fatalf("%s: %v", tc.algorithm, err)
		}
		if name != tc.name || got != tc.want {
			t.Errorf("%s: got %s %s", tc.algorithm, name, got)
		}
	}
}

func TestReaderAndUnsupported(t *testing.T) {
	name, got, err := Reader(strings.NewReader("hello"), "sha-256")
	if err != nil || name != "SHA-256" {
		t.Fatalf("Reader: %s %v", name, err)
	}
	if got != "2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824" {
		t.Fatalf("digest = %s", got)
	}
	if _, _, err := Reader(strings.NewReader("x"), "md5"); !errors.Is(err, ErrUnsupportedAlgorithm) {
		t.Fatalf("expected ErrUnsupportedAlgorithm, got %v", err)
	}
}
