"""Local dev server + Boomlings CORS proxy for testing Geo Dash on PC.
Run: python tools/dev_server.py
Then open: http://localhost:8080/index.html
"""
import http.server
import os
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8080


class GeoHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def do_GET(self):
        if self.path.startswith('/gd-song/'):
            qs = urllib.parse.urlparse(self.path).query
            params = urllib.parse.parse_qs(qs)
            raw_url = (params.get('url') or [''])[0]
            if not raw_url.startswith(('http://', 'https://')):
                self.send_error(400, 'Invalid song url')
                return
            req = urllib.request.Request(raw_url, headers={'User-Agent': 'Mozilla/5.0'})
            try:
                with urllib.request.urlopen(req, timeout=15) as resp:
                    ctype = resp.headers.get('Content-Type') or 'audio/mpeg'
                    clen = resp.headers.get('Content-Length')
                    self.send_response(200)
                    self.send_header('Content-Type', ctype)
                    if clen:
                        self.send_header('Content-Length', clen)
                    self.send_header('Access-Control-Allow-Origin', '*')
                    self.end_headers()
                    while True:
                        chunk = resp.read(65536)
                        if not chunk:
                            break
                        self.wfile.write(chunk)
            except Exception as e:
                self.send_response(502)
                self.end_headers()
                self.wfile.write(str(e).encode('utf-8'))
            return
        super().do_GET()

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.end_headers()

    def do_POST(self):
        if not self.path.startswith('/gd-api/'):
            self.send_error(404)
            return
        endpoint = self.path[len('/gd-api/'):]
        length = int(self.headers.get('Content-Length', 0))
        body = self.rfile.read(length) if length > 0 else b''
        url = 'https://www.boomlings.com/database/' + endpoint
        req = urllib.request.Request(
            url,
            data=body,
            headers={
                'Content-Type': 'application/x-www-form-urlencoded',
                'User-Agent': ''
            },
            method='POST'
        )
        try:
            with urllib.request.urlopen(req, timeout=12) as resp:
                data = resp.read()
                self.send_response(resp.status)
                self.send_header('Content-Type', 'text/plain; charset=utf-8')
                self.send_header('Access-Control-Allow-Origin', '*')
                self.end_headers()
                self.wfile.write(data)
        except Exception as e:
            self.send_response(502)
            self.end_headers()
            self.wfile.write(str(e).encode('utf-8'))


if __name__ == '__main__':
    print('Geo Dash Dev Server running at http://localhost:%d/index.html' % PORT)
    print('Boomlings API proxy active at /gd-api/*')
    http.server.ThreadingHTTPServer(('127.0.0.1', PORT), GeoHandler).serve_forever()
