//go:build windows

package main

import (
	"archive/zip"
	"bytes"
	_ "embed"
	"encoding/json"
	"fmt"
	"io"
	"mime"
	"net"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"strconv"
	"strings"
	"syscall"
	"time"
	"unsafe"

	"github.com/jchv/go-webview2"
)

//go:embed assets_bundle.zip
var embeddedBundle []byte

var (
	user32                     = syscall.NewLazyDLL("user32.dll")
	procGetSystemMetrics       = user32.NewProc("GetSystemMetrics")
	procSetWindowLongPtrW      = user32.NewProc("SetWindowLongPtrW")
	procSetWindowPos           = user32.NewProc("SetWindowPos")
	procShowWindow             = user32.NewProc("ShowWindow")
	procSetProcessDpiAwareness = user32.NewProc("SetProcessDpiAwarenessContext")
)

const (
	smCxScreen       = 0
	smCyScreen       = 1
	gwlStyle         = ^uintptr(15) // -16
	wsPopup          = 0x80000000
	wsVisible        = 0x10000000
	swpFrameChanged  = 0x0020
	swpNoOwnerZOrder = 0x0200
	swShow           = 5
)

type cliOptions struct {
	windowed     bool
	width        int
	height       int
	screenInches float64
	debug        bool
}

func parseCLIArgs(args []string) cliOptions {
	opts := cliOptions{}
	for i := 0; i < len(args); i++ {
		arg := args[i]
		switch arg {
		case "--":
			continue
		case "--windowed", "-w":
			opts.windowed = true
		case "--debug":
			opts.debug = true
		case "--resolution":
			if i+1 < len(args) {
				parts := strings.Split(strings.ToLower(args[i+1]), "x")
				if len(parts) == 2 {
					w, errW := strconv.Atoi(parts[0])
					h, errH := strconv.Atoi(parts[1])
					if errW == nil && errH == nil && w > 0 && h > 0 {
						opts.width = w
						opts.height = h
						opts.windowed = true
					}
				}
				i++
			}
		case "--width":
			if i+1 < len(args) {
				if w, err := strconv.Atoi(args[i+1]); err == nil && w > 0 {
					opts.width = w
					opts.windowed = true
				}
				i++
			}
		case "--height":
			if i+1 < len(args) {
				if h, err := strconv.Atoi(args[i+1]); err == nil && h > 0 {
					opts.height = h
					opts.windowed = true
				}
				i++
			}
		case "--screen-inches":
			if i+1 < len(args) {
				if inc, err := strconv.ParseFloat(args[i+1], 64); err == nil && inc > 0 {
					opts.screenInches = inc
				}
				i++
			}
		}
	}
	return opts
}

func enablePerMonitorDPI() {
	// DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2 = -4
	dpiCtx := ^uintptr(3)
	_, _, _ = procSetProcessDpiAwareness.Call(dpiCtx)
}

func getPrimaryScreenSize() (int, int) {
	w, _, _ := procGetSystemMetrics.Call(smCxScreen)
	h, _, _ := procGetSystemMetrics.Call(smCyScreen)
	if w <= 0 || h <= 0 {
		return 1920, 1080
	}
	return int(w), int(h)
}

func makeBorderlessFullscreen(hwnd unsafe.Pointer, screenW, screenH int) {
	if hwnd == nil {
		return
	}
	h := uintptr(hwnd)
	_, _, _ = procSetWindowLongPtrW.Call(h, gwlStyle, uintptr(wsPopup|wsVisible))
	_, _, _ = procSetWindowPos.Call(
		h,
		0,
		0,
		0,
		uintptr(screenW),
		uintptr(screenH),
		swpFrameChanged|swpNoOwnerZOrder,
	)
	_, _, _ = procShowWindow.Call(h, swShow)
}

func contentTypeForExt(name string) string {
	ext := strings.ToLower(path.Ext(name))
	switch ext {
	case ".html":
		return "text/html; charset=utf-8"
	case ".js", ".mjs":
		return "application/javascript; charset=utf-8"
	case ".css":
		return "text/css; charset=utf-8"
	case ".svg":
		return "image/svg+xml"
	case ".png":
		return "image/png"
	case ".ttf":
		return "font/ttf"
	case ".woff2":
		return "font/woff2"
	case ".mp3":
		return "audio/mpeg"
	case ".wav":
		return "audio/wav"
	case ".mp4":
		return "video/mp4"
	case ".json":
		return "application/json; charset=utf-8"
	default:
		if ct := mime.TypeByExtension(ext); ct != "" {
			return ct
		}
		return "application/octet-stream"
	}
}

func startEmbeddedAssetServer(zipReader *zip.Reader) (string, *http.Server, error) {
	files := make(map[string]*zip.File, len(zipReader.File))
	for _, zf := range zipReader.File {
		clean := strings.TrimPrefix(path.Clean("/"+filepath.ToSlash(zf.Name)), "/")
		files[clean] = zf
	}

	mux := http.NewServeMux()
	mux.HandleFunc("/", func(rw http.ResponseWriter, req *http.Request) {
		rel := strings.TrimPrefix(path.Clean(req.URL.Path), "/")
		if rel == "" || rel == "." {
			rel = "index.html"
		}
		zf, ok := files[rel]
		if !ok {
			http.NotFound(rw, req)
			return
		}
		rc, err := zf.Open()
		if err != nil {
			http.Error(rw, "failed to open embedded asset", http.StatusInternalServerError)
			return
		}
		data, err := io.ReadAll(rc)
		_ = rc.Close()
		if err != nil {
			http.Error(rw, "failed to read embedded asset", http.StatusInternalServerError)
			return
		}

		rw.Header().Set("Content-Type", contentTypeForExt(rel))
		rw.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
		http.ServeContent(rw, req, path.Base(rel), time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC), bytes.NewReader(data))
	})

	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		return "", nil, err
	}
	srv := &http.Server{Handler: mux}
	go func() {
		_ = srv.Serve(ln)
	}()
	return fmt.Sprintf("http://%s", ln.Addr().String()), srv, nil
}

func appDataRootDir() string {
	base, err := os.UserConfigDir()
	if err != nil || base == "" {
		base = os.TempDir()
	}
	dir := filepath.Join(base, "LesCartesMagiques")
	_ = os.MkdirAll(dir, 0o755)
	return dir
}

func main() {
	enablePerMonitorDPI()
	opts := parseCLIArgs(os.Args[1:])

	// Allow zero-gesture audio & video playback and disable browser popups in WebView2
	_ = os.Setenv(
		"WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS",
		"--autoplay-policy=no-user-gesture-required --disable-features=msWebOOUI,msPdfOOUI",
	)

	zipReader, err := zip.NewReader(bytes.NewReader(embeddedBundle), int64(len(embeddedBundle)))
	if err != nil {
		return
	}

	baseURL, srv, err := startEmbeddedAssetServer(zipReader)
	if err != nil {
		return
	}
	defer func() {
		_ = srv.Close()
	}()

	screenW, screenH := getPrimaryScreenSize()
	winW := screenW
	winH := screenH
	if opts.windowed {
		if opts.width > 0 && opts.height > 0 {
			winW = opts.width
			winH = opts.height
		} else {
			winW = 1280
			winH = 720
		}
	}

	dataRoot := appDataRootDir()
	configFile := filepath.Join(dataRoot, "config.json")
	webviewDataDir := filepath.Join(dataRoot, "WebView2Data")

	w := webview2.NewWithOptions(webview2.WebViewOptions{
		Debug:     opts.debug,
		AutoFocus: true,
		DataPath:  webviewDataDir,
		WindowOptions: webview2.WindowOptions{
			Title:  "Les Cartes Magiques",
			Width:  uint(winW),
			Height: uint(winH),
			IconId: 2,
			Center: opts.windowed,
		},
	})
	if w == nil {
		return
	}
	defer w.Destroy()

	if !opts.windowed {
		makeBorderlessFullscreen(w.Window(), screenW, screenH)
	} else {
		w.SetSize(winW, winH, webview2.HintNone)
	}

	// Hydrate persisted config from %APPDATA%\LesCartesMagiques\config.json
	if rawCfg, readErr := os.ReadFile(configFile); readErr == nil && len(rawCfg) > 0 {
		encoded, marshalErr := json.Marshal(string(rawCfg))
		if marshalErr == nil {
			w.Init(fmt.Sprintf("window.__NATIVE_INITIAL_CONFIG__ = %s;", string(encoded)))
		}
	}

	// Disable browser context menu unless --debug is enabled
	if !opts.debug {
		w.Init("window.addEventListener('contextmenu', function(e) { e.preventDefault(); });")
	}

	_ = w.Bind("__nativeSaveConfig", func(jsonPayload string) error {
		tmp := configFile + ".tmp"
		if writeErr := os.WriteFile(tmp, []byte(jsonPayload), 0o644); writeErr != nil {
			return writeErr
		}
		return os.Rename(tmp, configFile)
	})

	_ = w.Bind("__nativeQuit", func() error {
		w.Terminate()
		return nil
	})

	targetURL := fmt.Sprintf("%s/index.html", baseURL)
	if opts.screenInches > 0 {
		targetURL = fmt.Sprintf("%s?inches=%.2f", targetURL, opts.screenInches)
	}
	w.Navigate(targetURL)
	w.Run()
}
