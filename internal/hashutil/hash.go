package hashutil

import (
	"crypto/sha1"
	"crypto/sha256"
	"crypto/sha512"
	"encoding/hex"
	"errors"
	"hash"
	"io"
	"strings"
)

var ErrUnsupportedAlgorithm = errors.New("unsupported algorithm")

func Algorithm(name string) (string, func() hash.Hash, error) {
	switch strings.ToLower(strings.TrimSpace(strings.ReplaceAll(name, "-", ""))) {
	case "sha1":
		return "SHA-1", sha1.New, nil
	case "sha256", "":
		return "SHA-256", sha256.New, nil
	case "sha384":
		return "SHA-384", sha512.New384, nil
	case "sha512":
		return "SHA-512", sha512.New, nil
	default:
		return "", nil, ErrUnsupportedAlgorithm
	}
}

func Reader(r io.Reader, algorithm string) (name string, digest string, err error) {
	name, newHash, err := Algorithm(algorithm)
	if err != nil {
		return "", "", err
	}
	h := newHash()
	if _, err := io.Copy(h, r); err != nil {
		return "", "", err
	}
	return name, hex.EncodeToString(h.Sum(nil)), nil
}

func Bytes(data []byte, algorithm string) (name string, digest string, err error) {
	return Reader(strings.NewReader(string(data)), algorithm)
}
