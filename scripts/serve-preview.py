"""在回环地址预览线上目录。仅转发普通与生产的公开目录和分页。"""

import argparse
import http.client
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import parse_qsl, urlencode, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener


ROOT = Path(__file__).resolve().parents[1]
ORIGIN = 'https://yokry.com'
CATALOG_PATHS = {'/api/v1/catalog/', '/prod/api/v1/catalog/'}
CATALOG_PAGE_PATHS = {path + 'page/' for path in CATALOG_PATHS}
MAX_RESPONSE = 8 * 1024 * 1024


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


class PreviewHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT / 'preview', **kwargs)

    def do_GET(self):
        url = urlsplit(self.path)
        path = url.path
        if path in CATALOG_PATHS:
            self.send_catalog(path)
            return
        if path in CATALOG_PAGE_PATHS:
            try:
                query = parse_qsl(url.query, strict_parsing=True, max_num_fields=3)
                keys = {key for key, _ in query}
                if len(url.query) > 420 or len(keys) != len(query) or keys - {'offset', 'positions', 'version'}:
                    raise ValueError('分页参数无效')
            except ValueError:
                self.send_error(400, 'Invalid catalog page')
                return
            self.send_catalog(path + ('?' + urlencode(query, safe=',') if query else ''))
            return
        if path == '/prod':
            self.send_response(302)
            self.send_header('Location', '/prod/')
            self.end_headers()
            return
        if path in ('/prod/', '/prod/index.html', '/prod/ui-config.json'):
            self.path = path.removeprefix('/prod')
        super().do_GET()

    def send_catalog(self, path):
        encodings = self.headers.get('Accept-Encoding', '').lower().split(',')
        gzip = any(encoding.strip() == 'gzip' for encoding in encodings)
        request = Request(ORIGIN + path, headers={
            'Accept': 'application/json', 'Accept-Encoding': 'gzip' if gzip else 'identity',
        })
        try:
            with build_opener(NoRedirect()).open(request, timeout=7) as response:
                if response.status != 200 or response.headers.get_content_type() != 'application/json':
                    raise ValueError('目录接口响应无效')
                encoding = response.headers.get('Content-Encoding', 'identity').lower()
                if encoding not in ('identity', 'gzip') or (encoding == 'gzip' and not gzip):
                    raise ValueError('目录接口编码无效')
                body = response.read(MAX_RESPONSE + 1)
                if len(body) > MAX_RESPONSE:
                    raise ValueError('目录接口响应超出预览限制')
        except HTTPError as error:
            self.send_error(error.code if error.code in (400, 404, 409) else 502, 'Catalog unavailable')
            return
        except (OSError, URLError, ValueError, http.client.HTTPException):
            self.send_error(502, 'Catalog unavailable')
            return
        self.send_response(200)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Vary', 'Accept-Encoding')
        if encoding == 'gzip':
            self.send_header('Content-Encoding', encoding)
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        try:
            self.wfile.write(body)
        except (BrokenPipeError, ConnectionResetError):
            pass  # 浏览器已超时或离开页面。


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', type=int, default=8765)
    args = parser.parse_args()
    with ThreadingHTTPServer(('127.0.0.1', args.port), PreviewHandler) as server:
        print(f'普通预览 http://127.0.0.1:{server.server_port}/，生产预览 http://127.0.0.1:{server.server_port}/prod/', flush=True)
        server.serve_forever()
