"""PTY smoke test with isolated user data and an offline Ollama protocol fixture."""
import json, os, threading, tempfile, time
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import pexpect

class Fixture(BaseHTTPRequestHandler):
    def log_message(self,*args):
        return
    def reply(self,value):
        self.send_response(200)
        self.send_header('Content-Type','application/json')
        self.end_headers()
        self.wfile.write(json.dumps(value).encode()+b'\n')
    def do_GET(self):
        self.reply({'models':[{'name':'fixture'}]})
    def do_POST(self):
        request=json.loads(self.rfile.read(int(self.headers['content-length'])))
        assert not request.get('tools')
        if 'cancel this turn' in str(request.get('messages',[])[-1:]):
            time.sleep(1)
            try:
                self.reply({'message':{'content':'STALE_OUTPUT'},'done':True})
            except (BrokenPipeError, ConnectionResetError):
                pass
            return
        time.sleep(.4)
        self.reply({'message':{'content':'REPLY_VERIFIED'},'done':True,'prompt_eval_count':6,'eval_count':3})

entry=Path(__file__).resolve().parents[1]/'bin/prompt-works.js'
with tempfile.TemporaryDirectory() as root,ThreadingHTTPServer(('127.0.0.1',0),Fixture) as server:
    threading.Thread(target=server.serve_forever,daemon=True).start()
    env=dict(os.environ,HOME=root,USERPROFILE=root,DEFAULT_PROVIDER='ollama',
             OLLAMA_MODEL='fixture',OLLAMA_BASE_URL='http://127.0.0.1:'+str(server.server_port),
             PROVIDER_FALLBACK_ENABLED='false',TERM='xterm-256color',NO_COLOR='1')
    child=pexpect.spawn('node',[str(entry),'--provider','ollama','chat','--exec','off'],
                        cwd=root,env=env,encoding='utf-8',timeout=6,dimensions=(42,120))
    try:
        child.expect('fixture')
        child.send('/help'); child.send('\r')
        child.expect('/exit')
        for command,expected in [('/agent-clean','Local Manjaro home required'),
                                 ('/agent-clean apply','Review the local batch for agent-clean'),
                                 ('/maintain Order apply','Review the local batch for maintain-order')]:
            child.send(command)
            child.expect_exact(command)
            time.sleep(.15)
            child.send('\r')
            child.expect_exact(expected)
            time.sleep(.15)
        for cols in [72,40,120]:
            child.setwinsize(42,cols)
            time.sleep(.2)
            assert child.isalive()
        child.send('cancel this turn')
        child.expect('cancel this turn')
        child.send('\r')
        time.sleep(.25)
        child.send('\x1b')
        child.expect('Turn cancelled')
        child.send('verify this turn')
        child.expect('verify this turn')
        child.send('\r')
        child.expect('REPLY_VERIFIED')
        time.sleep(.25)
        child.send('/exit')
        child.send('\r')
        child.expect(pexpect.EOF)
        child.close()
        assert child.exitstatus==0
        saved=list((Path(root)/'.prompt-works/sessions').glob('*.json'))
        assert saved and 'REPLY_VERIFIED' in saved[0].read_text()
        assert 'STALE_OUTPUT' not in saved[0].read_text()
        print('PASS PTY cleanup guard, Escape cancellation, help, 120/72/40/120 columns, offline HTTP streaming, session save and exit')
    finally:
        if child.isalive(): child.close(force=True)
        server.shutdown()
