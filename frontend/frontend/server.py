import http.server
import socketserver
import os
import sys

# Default port 5500 (or first argument if provided)
PORT = int(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1].isdigit() else 5500
DIRECTORY = os.path.dirname(os.path.abspath(__file__))

class AgriPulseHTTPRequestHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIRECTORY, **kwargs)

    def end_headers(self):
        # Prevent aggressive browser caching of static JS/CSS during development
        self.send_header('Cache-Control', 'no-cache, no-store, must-revalidate')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        super().end_headers()

def main():
    socketserver.ThreadingTCPServer.allow_reuse_address = True
    try:
        with socketserver.ThreadingTCPServer(("", PORT), AgriPulseHTTPRequestHandler) as httpd:
            print("\n" + "=" * 60)
            print("  AgriPulse Frontend Server is running:")
            print(f"  - App URL:        http://localhost:{PORT}")
            print(f"  - Direct Link:    http://localhost:{PORT}/index.html")
            print("  - Backend API:    http://localhost:8000")
            print("  (Press Ctrl + C to stop)")
            print("=" * 60 + "\n")
            httpd.serve_forever()
    except OSError as e:
        if "address already in use" in str(e).lower() or e.errno == 10048 or e.errno == 98:
            print(f"\nError: Port {PORT} is already in use.")
            print(f"Check if another process is running on http://localhost:{PORT}\n")
        else:
            raise

if __name__ == "__main__":
    main()
