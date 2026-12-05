"""Serve the static site on localhost with byte-range support for MP3s."""

import argparse
from functools import partial
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import re


class PreviewHandler(SimpleHTTPRequestHandler):
    def send_head(self):
        self.range_length = None
        path = Path(self.translate_path(self.path))
        self.is_mp3 = path.suffix.lower() == '.mp3' and path.is_file()
        requested = self.headers.get('Range', '')
        match = re.fullmatch(r'bytes=([0-9]*)-([0-9]*)', requested)
        if self.command != 'GET' or not self.is_mp3 or not match or not any(match.groups()):
            return super().send_head()

        try:
            audio = path.open('rb')
        except OSError:
            return super().send_head()

        try:
            stat = os.fstat(audio.fileno())
            modified = self.date_time_string(stat.st_mtime)
            validator = self.headers.get('If-Range')
            if validator is not None and validator != modified:
                audio.close()
                return super().send_head()

            first, last = match.groups()
            size = stat.st_size
            try:
                if first:
                    start = int(first)
                    end = min(int(last), size - 1) if last else size - 1
                else:
                    start = max(0, size - int(last))
                    end = size - 1
            except ValueError:
                audio.close()
                return super().send_head()

            if start > end:
                audio.close()
                self.send_response(HTTPStatus.REQUESTED_RANGE_NOT_SATISFIABLE)
                self.send_header('Content-Range', f'bytes */{size}')
                self.send_header('Content-Length', '0')
                self.end_headers()
                return None

            audio.seek(start)
            self.range_length = end - start + 1
            self.send_response(HTTPStatus.PARTIAL_CONTENT)
            self.send_header('Content-Type', self.guess_type(path.name))
            self.send_header('Content-Range', f'bytes {start}-{end}/{size}')
            self.send_header('Content-Length', str(self.range_length))
            self.send_header('Last-Modified', modified)
            self.end_headers()
            return audio
        except BaseException:
            audio.close()
            raise

    def end_headers(self):
        if getattr(self, 'is_mp3', False):
            self.send_header('Accept-Ranges', 'bytes')
        # 预览期间不要缓存。HTML 本身没有 ?v= 版本号，浏览器一旦按启发式规则缓存住
        # 它，就会一直引用旧版本的脚本和样式 —— 改了代码却「刷新了没变」。
        self.send_header('Cache-Control', 'no-store, must-revalidate')
        self.send_header('Pragma', 'no-cache')
        super().end_headers()

    def copyfile(self, source, outputfile):
        try:
            if self.range_length is None:
                super().copyfile(source, outputfile)
                return
            remaining = self.range_length
            while remaining:
                chunk = source.read(min(remaining, 64 * 1024))
                if not chunk:
                    break
                outputfile.write(chunk)
                remaining -= len(chunk)
        except (BrokenPipeError, ConnectionResetError):
            pass  # Browsers can cancel a download when seeking or switching songs.


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', type=int, default=8000)
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    handler = partial(PreviewHandler, directory=root)
    try:
        with ThreadingHTTPServer(('127.0.0.1', args.port), handler) as server:
            print(f'Preview at http://127.0.0.1:{server.server_port}/ (Ctrl+C to stop)', flush=True)
            server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == '__main__':
    main()
