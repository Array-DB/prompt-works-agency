import { createAgency, createFoundation, createGroundZerro, TaskStore, RecoveryManager, providerDiagnostics, loadAgencyConfig } from './index.js';
export function registerAgency(program) {
  program.command('doctor').description('Inspect provider configuration locally or check an explicit model')
    .option('--check <provider:model>', 'request the configured model inventory for one provider')
    .action(async ({check})=>{
      if(check===undefined){console.log(JSON.stringify(providerDiagnostics(), null, 2));return;}
      const split=check.indexOf(':');
      const provider=check.slice(0,split),model=check.slice(split+1);
      if(split<1||!['openai','openrouter','gemini','ollama'].includes(provider)||!model.trim())
        throw Error('Expected openai, openrouter, gemini or ollama followed by a colon and model');
      const {ProviderManager}=await import('../providers/manager.js');
      const {loadConfig}=await import('../config.js');
      const manager=new ProviderManager(loadConfig());
      let available=false;
      try{available=await manager.checkRoute({provider,model});}catch{ /* Suppress response details. */ }
      console.log(JSON.stringify({provider,available}));
      if(!available)process.exitCode=1;
    });
  const agents = program.command('agents').description('Agency SDK agent profiles');
  agents.command('inspect <id>').requiredOption('--store <directory>').action(async (id, opts) => {
    console.log(JSON.stringify(await new RecoveryManager(new TaskStore(opts.store)).inspect(id), null, 2));
  });
  agents.command('task <id> <objective>')
    .option('--local-json', 'require tool-free structured output from a loopback OpenAI-compatible server')
    .option('--max-steps <n>', 'maximum steps')
    .option('--max-duration-ms <n>', 'cooperative duration limit')
    .option('--store <directory>', 'checkpoint directory')
    .option('--research-dir <directory>', 'open the persistent Ground Zerro host exclusively')
    .option('--config <file>', 'trusted Agency configuration')
    .action(async (id, objective, options) => {
      const opts=program.opts();
      if(opts.apiKey||opts.adminKey||opts.baseUrl)throw Error('Use configured provider credentials for Agency SDK commands.');
      if(options.config&&options.store)throw Error('Use configuration persistence or --store, not both');
      const config=options.config?await loadAgencyConfig(options.config):{
        schemaVersion:1,runtime:{maxSteps:100,maxDurationMs:300000},
        ...(options.store?{persistence:{enabled:true,directory:options.store}}:{})
      };
      const controller=new AbortController();
      const cancel=()=>controller.abort();
      process.once('SIGINT',cancel);
      process.once('SIGTERM',cancel);
      let host;
      try {
        const services={};
        if(options.localJson){
          if(opts.provider!=='openai'||!opts.model)throw Error('Local JSON requires --provider openai and --model');
          const {ProviderManager}=await import('../providers/manager.js');
          const {loadConfig}=await import('../config.js');
          const cfg=loadConfig();
          const manager=new ProviderManager({...cfg,fallbackEnabled:false});
          const {apiKey,baseUrl}=cfg.providers.openai;
          manager.registerLocal({id:'local-json',apiKey,baseUrl,model:opts.model});
          services.manager=manager;
          services.routing={routes:[{id:'local-json',provider:'local-json',model:opts.model,capabilities:['text']}]};
        }
        host=options.researchDir?await createGroundZerro(config,{...services,directory:options.researchDir}):createFoundation(config,services);
        const foundation=host.foundation??host;
        const task=await foundation.gateway.run(id,objective,{
          maxSteps:Number(options.maxSteps??(options.config?config.runtime.maxSteps:8)),
          maxDurationMs:Number(options.maxDurationMs??(options.config?config.runtime.maxDurationMs:30000)),
          ...(options.localJson?{outputMode:'finish'}:{}),
          provider:options.localJson?'local-json':({claude:'anthropic',codex:'chatgpt'})[opts.provider]||opts.provider,
          model:opts.model,tools:[],signal:controller.signal
        });
        console.log(JSON.stringify(task,null,2));
        if(task.status!=='completed')process.exitCode=task.status==='cancelled'?130:1;
      } finally {
        process.off('SIGINT',cancel);
        process.off('SIGTERM',cancel);
        await host?.close();
      }
    });
  agents.command('list').action(() => console.log(JSON.stringify(createAgency().agents.list(), null, 2)));
  agents.command('run <id> <prompt>').action(async (id, prompt) => {
    const opts = program.opts();
    if (opts.apiKey || opts.adminKey || opts.baseUrl) throw new Error('Use configured provider credentials for Agency SDK commands.');
    const result = await createAgency().run(id, prompt, { provider: ({claude:'anthropic',codex:'chatgpt'})[opts.provider] || opts.provider, model: opts.model });
    console.log(opts.json ? JSON.stringify(result, null, 2) : result.text);
  });
}
