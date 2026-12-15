package ffmpeg

import (
	"context"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"time"
)

var (
	ErrUnavailable = errors.New("ffmpeg is not installed")
	ErrFailed      = errors.New("ffmpeg merge failed")
)

type Options struct {
	VideoPath  string
	AudioPath  string
	OutputPath string
	Timeout    time.Duration
}

func Available() bool {
	_, err := exec.LookPath("ffmpeg")
	return err == nil
}

func Merge(ctx context.Context, opts Options) error {
	if _, err := exec.LookPath("ffmpeg"); err != nil {
		return ErrUnavailable
	}
	timeout := opts.Timeout
	if timeout <= 0 {
		timeout = 5 * time.Minute
	}
	ctx, cancel := context.WithTimeout(ctx, timeout)
	defer cancel()
	cmd := exec.CommandContext(ctx, "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
		"-i", opts.VideoPath,
		"-i", opts.AudioPath,
		"-c:v", "copy",
		"-c:a", "aac",
		"-shortest",
		"-movflags", "+faststart",
		opts.OutputPath,
	)
	out, err := cmd.CombinedOutput()
	if err != nil {
		if errors.Is(ctx.Err(), context.DeadlineExceeded) {
			return fmt.Errorf("%w: timeout", ErrFailed)
		}
		return fmt.Errorf("%w: %s", ErrFailed, string(out))
	}
	if st, err := os.Stat(opts.OutputPath); err != nil || st.Size() == 0 {
		return fmt.Errorf("%w: empty output", ErrFailed)
	}
	return nil
}
