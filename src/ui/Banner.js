import React from 'react';
import {Box,Text} from 'ink';
import htm from 'htm';
import os from 'node:os';
import {frameWidth} from './layout.js';
export {frameWidth} from './layout.js';
const html=htm.bind(React.createElement);
const letters={L:['█    ','█    ','█    ','█    ','█████'],E:['█████','█    ','████ ','█    ','█████'],G:[' ████','█    ','█ ███','█   █',' ███ '],A:[' ███ ','█   █','█████','█   █','█   █'],C:[' ████','█    ','█    ','█    ',' ████'],Y:['█   █',' █ █ ','  █  ','  █  ','  █  ']};
export const logo=Array.from({length:5},(_,i)=>[...'LEGACY'].map(c=>letters[c][i]).join(' '));
export function Banner({version,model,providerStatus,exec,contexts=0}) {
 const w=frameWidth(),rule='─'.repeat(Math.max(1,w-2));
 const profile=process.env.PROMPT_WORKS_LEGACY_WINDOW==='1';
 const provider=String(model||'').split(':')[0]||'unknown';
 const mib=n=>Math.round(n/1048576);
 return html`<${Box} flexDirection="column" width=${w}>
 <${Box} borderStyle="single" borderColor="cyan" flexDirection="column" alignItems="center">
 <${Text} dimColor>Welcome to<//>
 ${w>=37?logo.map((line,i)=>html`<${Text} key=${i} color=${i<3?'cyanBright':'cyan'}>${line}<//>`):html`<${Text} color="cyanBright" bold>LEGACY<//>`}
 <${Text} color="cyan">PromptWorks · v${version}<//><//>
 <${Text}>Agent G0 · The Asset<//>
 <${Text} color="cyan">Mission control / developer CLI<//>
 <${Text} dimColor>${rule}<//>
 <${Text} color="cyan">● Provider: ${provider==='chatgpt'?'OpenAI Codex':provider}<//>
 <${Text} color=${providerStatus?.connected?'cyan':'yellow'}>● Auth: ${providerStatus?providerStatus.connected?'connected':'not connected':'checking…'}<//>
 <${Text} color="cyan">● Model: ${String(model||'not reported').replace(/^chatgpt:/,'')}<//>
 <${Text} color="cyan">● Profile: ${profile?'promptworksdk':'interactive'}<//>
 <${Text} color="cyan">● Exec: ${exec||'ask'} · Context: ${contexts}<//>
 <${Text} color="cyan">● RAM: ${mib(os.freemem())}/${mib(os.totalmem())} MiB<//>
 <${Text} dimColor>${rule}<//>
 <${Text} color="cyanBright">FRAMEWORK SERVICES<//>
 <${Text} color="cyan">○ /journal · Obsidian reader<//>
 <${Text} color="cyan">○ /team · execution information<//>
 <${Text} color="cyan">○ /connect codex · browser login<//>
 <${Text} color="cyan">○ /settings · session configuration<//>
 <${Text} dimColor>Journal queue: not connected<//>
 <${Text} dimColor>${rule}<//><//>`;
}
