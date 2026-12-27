"""Local-only chapter launcher. No dependency installation or shared state."""
import http.server, os, sys, webbrowser
os.chdir(os.path.dirname(os.path.abspath(__file__)))
class OfficeServer(http.server.ThreadingHTTPServer):
    # A single page requests dozens of modules before importing the scene.
    request_queue_size = 64

class Local(http.server.SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    timeout = 12
    def end_headers(self):
        self.send_header("Cache-Control","no-cache")
        super().end_headers()
    def log_message(self,*args):
        pass
with OfficeServer(('127.0.0.1',int(sys.argv[1]) if len(sys.argv)>1 else 0),Local) as server:
    url='http://127.0.0.1:%s/' % server.server_port
    print('忍无可忍 · 明天再说',url,'关闭此窗口可停止服务',flush=True)
    if len(sys.argv)==1: webbrowser.open(url)
    try: server.serve_forever()
    except KeyboardInterrupt: pass
