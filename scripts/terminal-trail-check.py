"""Interactive approvals, denials, cancellation and result rendering in an isolated PTY."""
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
        assert request.get('tools')
        last=request['messages'][-1]
        if last['role']=='tool':
            results.append(last['content'])
            time.sleep(.25)
            self.reply({'message':{'content':'RESULT_'+str(len(results))},'done':True})
            return
        command={'approve':'printf TRAIL_OK','deny':'touch forbidden','cancel':'sleep 10'}[last['content']]
        call={'id':last['content'],'function':{'name':'bash','arguments':{'command':command}}}
        self.reply({'message':{'content':'','tool_calls':[call]},'done':True})

results=[]
entry=Path(__file__).resolve().parents[1]/'bin/prompt-works.js'
with tempfile.TemporaryDirectory() as root,ThreadingHTTPServer(('127.0.0.1',0),Fixture) as server:
    threading.Thread(target=server.serve_forever,daemon=True).start()
    env=dict(os.environ,HOME=root,USERPROFILE=root,DEFAULT_PROVIDER='ollama',
             OLLAMA_MODEL='fixture',OLLAMA_BASE_URL='http://127.0.0.1:'+str(server.server_port),
             PROVIDER_FALLBACK_ENABLED='false',TERM='xterm-256color',NO_COLOR='1')
    child=pexpect.spawn('node',[str(entry),'--provider','ollama','chat','--exec','ask'],
                        cwd=root,env=env,encoding='utf-8',timeout=6,dimensions=(42,120))
    try:
        child.expect('fixture')
        for index,word in enumerate(['approve','deny','cancel'],1):
            child.send(word)
            child.expect(word)
            child.send('\r')
            child.expect_exact('run?')
            child.send('n' if word=='deny' else 'y')
            if word=='cancel':
                child.expect_exact('Running: sleep 10')
                child.send('\x1b')
                child.expect_exact('Cancelled')
                child.expect_exact('Turn cancelled')
            else:
                child.expect_exact('✓' if word=='approve' else '✖')
                child.expect_exact('RESULT_'+str(index))
            time.sleep(.25)
        assert len(results)==2 and 'TRAIL_OK' in results[0] and 'denied' in results[1]
        assert not (Path(root)/'forbidden').exists()
        child.send('/exit')
        child.send('\r')
        child.expect(pexpect.EOF)
        child.close()
        assert child.exitstatus==0
        print('PASS Ink PTY tool trail, approval, denial, running command cancellation, no follow-up dispatch')
    finally:
        if child.isalive(): child.close(force=True)
        server.shutdown()
