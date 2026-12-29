// Parish Planner for Windows: carries the web page and opens it in its own
// Microsoft Edge window. All of the app's logic lives in index.html.
package main

import (
	_ "embed"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
)

// Written by build.sh, so the exe and the released html are the same page.
//
//go:embed dist/parish-planner.html
var page []byte

func main() {
	if err := run(os.Args[1:]); err != nil {
		os.Exit(1)
	}
}

func run(extra []string) error {
	base, err := os.UserCacheDir() // %LocalAppData%
	if err != nil {
		return err
	}
	dir := filepath.Join(base, "ParishPlanner")
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}
	file := filepath.Join(dir, "index.html")
	if err := os.WriteFile(file, page, 0o644); err != nil {
		return err
	}
	address := (&url.URL{Scheme: "file", Path: "/" + filepath.ToSlash(file)}).String()

	if edge := findEdge(); edge != "" {
		// The profile folder holds the user's saved schedule. Moving it loses their data.
		args := []string{
			"--app=" + address,
			"--user-data-dir=" + filepath.Join(dir, "profile"),
			"--no-first-run",
			"--no-default-browser-check",
			"--window-size=1280,900",
		}
		if exec.Command(edge, append(args, extra...)...).Start() == nil {
			return nil
		}
	}
	return exec.Command("rundll32", "url.dll,FileProtocolHandler", address).Start()
}

func findEdge() string {
	for _, root := range []string{"ProgramFiles(x86)", "ProgramFiles", "LocalAppData"} {
		path := filepath.Join(os.Getenv(root), "Microsoft", "Edge", "Application", "msedge.exe")
		if _, err := os.Stat(path); err == nil {
			return path
		}
	}
	return ""
}
