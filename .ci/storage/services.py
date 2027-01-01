import json
import socketserver
import ssl
import sys
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from urllib.parse import parse_qs


def observe(value):
    with open("observations.jsonl", "a") as stream:
        print(json.dumps(value), file=stream, flush=True)


class Route(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_CONNECT(self):
        observe(["proxy", self.path])
        self.send_error(407)

    def do_POST(self):
        body = self.rfile.read(int(self.headers["Content-Length"]))
        observe(["direct", parse_qs(body.decode())["Action"][0]])
        self.send_response(403)
        self.send_header("Content-Type", "text/xml")
        self.end_headers()
        self.wfile.write(b"<ErrorResponse><Error><Code>AccessDenied</Code></Error></ErrorResponse>")


proxy = HTTPServer(("192.0.2.3", 8080), Route)
server = HTTPServer(("192.0.2.2", 8443), Route)
context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
context.load_cert_chain("local.crt", "local.key")
server.socket = context.wrap_socket(server.socket, server_side=True)
threading.Thread(target=proxy.serve_forever, daemon=True).start()
Path("ready").touch()
server.serve_forever()
