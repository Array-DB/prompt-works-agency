// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Public repositories only. Resolve metadata and an immutable HEAD snapshot.
import {requestJson} from '../search/agents.js';
export async function githubSnapshot(repository,{signal,fetcher=globalThis.fetch}={}){
  if(typeof repository!=='string'||!/^[a-z0-9][a-z0-9-]{0,38}\/[a-z0-9_.-]{1,100}$/i.test(repository)||
    ['.','..'].includes(repository.split('/')[1]))throw Error('Invalid repository');
  const get=path=>requestJson((url,init)=>{
    signal?.throwIfAborted();
    return fetcher(url,{...init,signal:signal?AbortSignal.any([signal,init.signal]):init.signal});
  },new URL('https://api.github.com/repos/'+repository+path),{headers:{accept:'application/vnd.github+json'}});
  const repo=await get('');
  if(repo?.private!==false||repo.full_name?.toLowerCase()!==repository.toLowerCase()||
    !repo.default_branch||repo.html_url!=='https://github.com/'+repo.full_name)throw Error('Unexpected public repository');
  const history=await get('/commits?per_page=1');
  const head=history?.[0];
  if(!/^[a-f0-9]{40}$/.test(head?.sha)||typeof head.commit?.message!=='string')throw Error('Missing HEAD');
  signal?.throwIfAborted();
  return {repository:repo.full_name,url:repo.html_url,branch:repo.default_branch,
    sha:head.sha,subject:head.commit.message.split('\n')[0].slice(0,240),commitUrl:repo.html_url+'/commit/'+head.sha};
}
