import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {runFetch} from '../src/exec/fetch.js';

test('HTTP rejects non-HTTP schemes and embedded credentials', async () => {
  for (const url of ['file:///tmp/test','data:text/plain,hello','http://user:pass@localhost/']) {
    assert.equal((await runFetch({url})).status,0);
  }
});
test('HTTP bounds text, binary and JSON responses by decoded bytes', async () => {
  const server=createServer((req,res)=>{
    res.setHeader('content-type',req.url==='/json'?'application/json':'text/plain');
    res.end('é'.repeat(600000));
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  try {
    const url=`http://127.0.0.1:${server.address().port}`;
    const head=await runFetch({url,body_mode:'head',head_bytes:10});
    assert.equal(head.bytes,10);
    const text=await runFetch({url,body_mode:'text'});
    assert.equal(text.bytes,1048576);
    for(const input of [{url,body_mode:'binary'},{url:url+'/json'}]) {
      const result=await runFetch(input);
      assert.equal(result.ok,false);assert.equal(result.truncated,true);
    }
  } finally {server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
});
