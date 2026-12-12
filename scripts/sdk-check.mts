import {createAgencyClient, type DocumentHit, type Job} from '@prompt-works/agency/integration';
export async function verify(options:Parameters<typeof createAgencyClient>[0]){
  const client=createAgencyClient(options);
  const job:Job=await client.submit('assistant','verify');
  await client.get(job.id);
  const document=await client.ingest('manual','quartz');
  const matches:DocumentHit[]=await client.search('quartz');
  await client.removeDocument(document.id);
  const task=await client.schedule({key:crypto.randomUUID(),agent:"assistant",objective:"check",due:Date.now()+60000,confirm:true});
  await client.cancelSchedule(task.id);
  // @ts-expect-error resource identifiers must be strings
  await client.get(42);
  return matches;
}
