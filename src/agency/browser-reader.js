// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// An isolated, script-free rendering context for host-approved HTTPS documents.
import {BrowserGateway} from './production.js';

export function createBrowserReader(browser,{origins=[],fetcher=globalThis.fetch,timeoutMs=10000}={}){
  if(typeof browser?.newContext!=='function'||typeof fetcher!=='function'||
      !Number.isInteger(timeoutMs)||timeoutMs<100||timeoutMs>60000)throw Error('Invalid browser reader');
  return new BrowserGateway({
    async readPage(url,{signal,allowedOrigins}){
      const timeout=AbortSignal.timeout(timeoutMs);
      const stop=signal?AbortSignal.any([signal,timeout]):timeout;
      stop.throwIfAborted();
      const response=await fetcher(url,{signal:stop,credentials:'omit',redirect:'error',headers:{accept:'text/html,text/plain'}});
      const type=response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
      if(!response.ok||response.redirected||response.url!==url||!allowedOrigins.includes(new URL(response.url).origin)||
          !['text/html','text/plain'].includes(type)||!response.body){
        await response.body?.cancel();
        throw Error('Browser response denied');
      }
      const chunks=[];
      let bytes=0;
      for await(const chunk of response.body){
        stop.throwIfAborted();
        bytes+=chunk.byteLength;
        if(bytes>1048576)throw Error('Browser response too large');
        chunks.push(chunk);
      }
      const source=Buffer.concat(chunks).toString('utf8');
      stop.throwIfAborted();
      const context=await browser.newContext({javaScriptEnabled:false,serviceWorkers:'block',acceptDownloads:false,offline:true});
      const cancel=()=>{void context.close().catch(()=>{});};
      stop.addEventListener('abort',cancel,{once:true});
      try{
        stop.throwIfAborted();
        await context.route('**/*',route=>route.abort());
        const page=await context.newPage();
        const html=type==='text/plain'?'<pre>'+source.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</pre>':source;
        await page.setContent(html,{waitUntil:'domcontentloaded',timeout:timeoutMs});
        const text=await page.locator('body').innerText({timeout:timeoutMs});
        stop.throwIfAborted();
        return {url,text};
      }finally{
        stop.removeEventListener('abort',cancel);
        await context.close();
      }
    }
  },{origins});
}
