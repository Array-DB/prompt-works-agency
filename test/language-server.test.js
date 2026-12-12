import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import rpc from 'vscode-jsonrpc/node.js';
import {LanguageServerGateway} from '../src/agency/index.js';

test('Git fixture with real TypeScript hover, definition, references and denial',{timeout:20000},async t=>{
  const root=mkdtempSync(join(tmpdir(),'agency-lsp-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  execFileSync('git',['init','-q'],{cwd:root});
  const file=join(root,'fixture.ts');
  const text='const amount: number = 42;\nconsole.log(amount);\n';
  writeFileSync(file,text);
  const uri=pathToFileURL(file).href;
  const child=spawn(process.execPath,[resolve('node_modules/typescript-language-server/lib/cli.mjs'),'--stdio'],{cwd:root});
  const conn=rpc.createMessageConnection(new rpc.StreamMessageReader(child.stdout),new rpc.StreamMessageWriter(child.stdin));
  t.after(()=>{conn.dispose();child.kill();});
  conn.listen();
  await conn.sendRequest('initialize',{processId:process.pid,rootUri:pathToFileURL(root).href,capabilities:{},
    initializationOptions:{tsserver:{path:resolve('node_modules/typescript/lib/tsserver.js')}}});
  await conn.sendNotification('initialized',{});
  await conn.sendNotification('textDocument/didOpen',{textDocument:{uri,languageId:'typescript',version:1,text}});
  const gateway=new LanguageServerGateway((method,params)=>conn.sendRequest(method,params),{documents:[uri]});
  const pos={line:1,character:14};
  await assert.rejects(gateway.query('textDocument/rename',uri,pos),/denied/);
  const hover=await gateway.query('textDocument/hover',uri,pos);
  assert.match(JSON.stringify(hover.contents),/amount: number/);
  const [definition]=await gateway.query('textDocument/definition',uri,pos);
  assert.equal(definition.uri,uri);
  assert.equal(definition.range.start.line,0);
  const refs=await gateway.query('textDocument/references',uri,{line:0,character:7});
  assert.ok(refs.some(ref=>ref.uri===uri&&ref.range.start.line===1));
  await conn.sendRequest('shutdown');
  await conn.sendNotification('exit');
});
