export interface Job { id:string; agent:string; status:string; parent?:string|null; result?:null|{id:string;status:string;answer?:string} }
export interface Runtime { agency:{agents:{get(id:string):unknown}}; run(agent:string,objective:string,options:{tools:string[];correlationId:string;signal:AbortSignal}):Promise<{id:string;status:string;answer?:string}> }
export class TaskQueue { constructor(runtime:Runtime, options?:{concurrency?:number;capacity?:number}); submit(agent:string,objective:string):Job; get(id:string):Job|null; list():Job[]; cancel(id:string):Job|null; remove(id:string):boolean; close():void }
export interface LocalServer {listen(port?:number):Promise<{address:string;family:string;port:number}>;close():Promise<void>}
export function createAgencyServer(queue:TaskQueue,options:{token:string}):LocalServer;
export interface AgencyConfig {schemaVersion:1;project?:{name?:string;framework?:string};runtime?:{maxSteps?:number;maxDurationMs?:number};governance?:{allowedTools?:string[]};persistence?:{enabled?:boolean;directory?:string};audit?:{enabled?:boolean;path?:string};recovery?:{automaticReplay?:false}}
export function createIntegratedAgency(config:AgencyConfig,options?:{manager?:unknown;onEvent?:(event:unknown)=>void;queue?:{concurrency?:number;capacity?:number}}):{agency:Runtime['agency'];runtime:Runtime;config:AgencyConfig;queue:TaskQueue;createServer(options:{token:string}):LocalServer};

export interface DocumentHit {documentId:string;source:string;offset:number;content:string;score:number}
export interface AgencyClient {
  schedule(task:{key:string;agent:string;objective:string;due:number;confirm:true}):Promise<{id:string}>;
  cancelSchedule(id:string):Promise<{cancelRequested:boolean}>;
  ingest(source:string,content:string):Promise<{id:string}>;
  search(query:string):Promise<DocumentHit[]>;
  removeDocument(id:string):Promise<{removed:boolean}>;
 list():Promise<Job[]>; submit(agent:string,objective:string):Promise<Job>; get(id:string):Promise<Job>; cancel(id:string):Promise<Job> }
export function createAgencyClient(options:{baseUrl:string;token:string;timeoutMs?:number}):AgencyClient;
