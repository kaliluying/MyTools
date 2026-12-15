package ffmpeg

import (
	"context"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"testing"
	"time"
)

func TestMergeIntegration(t *testing.T) {
	if !Available() {
		t.Skip("ffmpeg not installed")
	}
	dir := t.TempDir()
	video := filepath.Join(dir, "video.mp4")
	audio := filepath.Join(dir, "audio.wav")
	output := filepath.Join(dir, "output.mp4")
	run := func(args ...string) {
		t.Helper()
		cmd := exec.Command("ffmpeg", append([]string{"-y", "-hide_banner", "-loglevel", "error"}, args...)...)
		if out, err := cmd.CombinedOutput(); err != nil {
			t.Fatalf("ffmpeg %v: %v %s", args, err, out)
		}
	}
	run("-f", "lavfi", "-i", "testsrc=duration=1:size=128x96:rate=10", "-c:v", "mpeg4", "-pix_fmt", "yuv420p", video)
	run("-f", "lavfi", "-i", "sine=frequency=440:duration=1", "-c:a", "pcm_s16le", audio)

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	if err := Merge(ctx, Options{VideoPath: video, AudioPath: audio, OutputPath: output}); err != nil {
		t.Fatalf("merge: %v", err)
	}
	info, err := os.Stat(output)
	if err != nil || info.Size() == 0 {
		t.Fatalf("output missing or empty: %v", err)
	}
	run("-i", output, "-f", "null", "-")

	if err := Merge(ctx, Options{VideoPath: filepath.Join(dir, "missing.mp4"), AudioPath: audio, OutputPath: output}); !errors.Is(err, ErrFailed) {
		t.Fatalf("expected ErrFailed for missing input, got %v", err)
	}
}
