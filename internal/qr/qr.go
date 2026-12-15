package qr

import (
	"bytes"
	"errors"
	"image"
	_ "image/gif"
	_ "image/jpeg"

	"github.com/makiuchi-d/gozxing"
	qrdecode "github.com/makiuchi-d/gozxing/qrcode"
	qrcode "github.com/skip2/go-qrcode"
)

var (
	ErrEmptyText   = errors.New("text is required")
	ErrTextTooLong = errors.New("text is too long")
	ErrInvalidSize = errors.New("size must be between 64 and 2048")
	ErrNotFound    = errors.New("qr code not found")
)

const MaxTextLength = 4096

func Generate(text string, size int) ([]byte, error) {
	if text == "" {
		return nil, ErrEmptyText
	}
	if len([]rune(text)) > MaxTextLength {
		return nil, ErrTextTooLong
	}
	if size == 0 {
		size = 256
	}
	if size < 64 || size > 2048 {
		return nil, ErrInvalidSize
	}
	code, err := qrcode.New(text, qrcode.Medium)
	if err != nil {
		return nil, err
	}
	code.DisableBorder = false
	return code.PNG(size)
}

func Decode(data []byte) (string, error) {
	img, _, err := image.Decode(bytes.NewReader(data))
	if err != nil {
		return "", err
	}
	bmp, err := gozxing.NewBinaryBitmapFromImage(img)
	if err != nil {
		return "", err
	}
	result, err := qrdecode.NewQRCodeReader().Decode(bmp, nil)
	if err != nil {
		return "", ErrNotFound
	}
	return result.GetText(), nil
}
