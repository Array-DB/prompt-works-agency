// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Host-owned local projects only. No project configuration, plug-ins or scripts run here.
import {lstatSync,readFileSync,realpathSync,unlinkSync} from 'node:fs';
import {join,resolve,dirname,relative,sep} from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {writeAtomic} from '../edit/apply.js';
import {diffLines} from '../edit/diff.js';

const require=createRequire(import.meta.url);
const digest=text=>text===null?null:createHash('sha256').update(text).digest('hex');
const validText=text=>typeof text==='string'&&text.isWellFormed()&&!text.includes('\0')&&Buffer.byteLength(text)<=128000;
const sourceFile=/\.(?:[cm]?[jt]s|tsx|jsx)$/;
const codeRoot=path=>{
  const root=resolve(path);
  if(!lstatSync(root).isDirectory())throw Error('Expected project directory');
  return realpathSync(root);
};

export class ProjectEditor {
  #root; #plans=new WeakMap(); #undo=[]; #index=new Map();
  constructor(root){this.#root=codeRoot(root);}
  #read(path){
    if(typeof path!=='string'||path.length>500||! /\.(?:[cm]?[jt]s|tsx|jsx|md|json|py|txt)$/.test(path))
      throw Error('Unsupported file');
    const parts=path.split('/');
    let full=this.#root;
    for(const [i,part] of parts.entries()){
      if(!/^[a-zA-Z0-9_][a-zA-Z0-9_. -]*$/.test(part)||part==='node_modules')throw Error('Unsafe project path');
      full=join(full,part);
      const stat=lstatSync(full,{throwIfNoEntry:false});
      if(i<parts.length-1){
        if(!stat?.isDirectory())throw Error('Unsafe project directory');
      }else if(!stat)return {full,text:null};
      else if(!stat.isFile()||stat.size>128000||stat.nlink!==1)throw Error('Unsafe project file');
    }
    const text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(readFileSync(full));
    if(!validText(text))throw Error('Unsupported project content');
    return {full,text};
  }
  preview(path,after){
    const {text:before}=this.#read(path);
    if(!validText(after)||after===before)throw Error('Invalid or unchanged edit');
    const a=before??'';
    const hunks=a.split('\n').length+after.split('\n').length<=1200?
      diffLines(a,after):[{ops:[{op:'del',line:a},{op:'add',line:after}]}];
    for(const h of hunks){h.ops.forEach(Object.freeze);Object.freeze(h.ops);Object.freeze(h);}
    const plan=Object.freeze({path,base:digest(before),result:digest(after),hunks:Object.freeze(hunks),content:after});
    this.#plans.set(plan,{path,before,after});
    return plan;
  }
  apply(plan,{confirm=false,signal}={}){
    signal?.throwIfAborted();
    if(confirm!==true||!this.#plans.has(plan))throw Error('Original preview and confirmation required');
    const change=this.#plans.get(plan);
    const {full,text}=this.#read(change.path);
    if(text!==change.before)throw Error('Stale preview');
    const result=writeAtomic(full,change.after,{capture:false});
    this.#plans.delete(plan);
    this.#undo.push(change);
    if(this.#undo.length>100)this.#undo.shift();
    return result;
  }
  undo({confirm=false}={}){
    const change=this.#undo.at(-1);
    if(confirm!==true||!change)throw Error('Undo confirmation and change required');
    const {full,text}=this.#read(change.path);
    if(text!==change.after)throw Error('Undo conflict');
    if(change.before===null)unlinkSync(full);
    else writeAtomic(full,change.before,{capture:false});
    this.#undo.pop();
    return change.path;
  }
  #source(path){
    const {text,full}=this.#read(path);
    if(text===null||!sourceFile.test(path))throw Error('Expected JS or TS source');
    const ts=require('typescript');
    const file=ts.createSourceFile(full,text,ts.ScriptTarget.Latest,true);
    return {ts,text,full,file};
  }
  exports(path){
    const {ts,file}=this.#source(path);
    if(file.parseDiagnostics.length)throw Error('Fix syntax before generating artifacts');
    return file.statements.filter(s=>ts.isFunctionDeclaration(s)&&s.name&&s.body&&
      s.modifiers?.some(m=>m.kind===ts.SyntaxKind.ExportKeyword)&&
      !s.modifiers.some(m=>m.kind===ts.SyntaxKind.DefaultKeyword)).map(s=>({
        name:s.name.text,parameters:s.parameters.map(p=>p.name.getText(file)),
        returns:s.type?.getText(file)??'inferred',line:file.getLineAndCharacterOfPosition(s.getStart(file)).line+1
      }));
  }
  async refresh({signal,maxFiles=200}={}){
    const {indexProject}=await import('./developer-workflows.js');
    const inventory=await indexProject(this.#root,{maxFiles});
    const next=new Map();
    const changed=[];
    for(const entry of inventory.files){
      signal?.throwIfAborted();
      const path=entry.path.split(sep).join('/');
      if(!sourceFile.test(path))continue;
      const hash=digest(this.#read(path).text);
      let record=this.#index.get(path);
      if(!record||record.hash!==hash){
        changed.push(path);
        record={path,hash,exports:this.exports(path)};
      }
      next.set(path,record);
    }
    const removed=[...this.#index.keys()].filter(k=>!next.has(k));
    this.#index=next;
    return {files:structuredClone([...next.values()]),changed,removed,truncated:inventory.truncated};
  }
  review(path){
    const {ts,full,text}=this.#source(path);
    // Resolve only the source and bundled standard library. No external project access.
    const options={allowJs:true,checkJs:true,noEmit:true,strict:true,types:[],noResolve:true,
      target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,lib:['lib.es2022.d.ts']};
    const libRoot=dirname(ts.getDefaultLibFilePath(options));
    const read=file=>{
      if(file===full)return text;
      if(dirname(file)===libRoot&&/^lib\.[a-z0-9.]+\.d\.ts$/i.test(relative(libRoot,file)))return ts.sys.readFile(file);
    };
    const host={
      getScriptFileNames:()=>[full],getScriptVersion:()=>'1',
      getScriptSnapshot:file=>{const data=read(file);return data===undefined?undefined:ts.ScriptSnapshot.fromString(data);},
      getCurrentDirectory:()=>this.#root,getCompilationSettings:()=>options,
      getDefaultLibFileName:ts.getDefaultLibFilePath,readFile:read,fileExists:f=>read(f)!==undefined
    };
    const service=ts.createLanguageService(host);
    try{
      const diagnostics=[...service.getSyntacticDiagnostics(full),...service.getSemanticDiagnostics(full)];
      return diagnostics.slice(0,100).map(d=>{
        const position=d.file.getLineAndCharacterOfPosition(d.start);
        const fixes=service.getCodeFixesAtPosition(full,d.start,d.start+d.length,[d.code],{},{}).filter(f=>
          f.changes.length===1&&f.changes[0].fileName===full&&!f.commands?.length).slice(0,3).map(f=>{
          let edited=text;
          for(const {span,newText} of [...f.changes[0].textChanges].sort((a,b)=>b.span.start-a.span.start))
            edited=edited.slice(0,span.start)+newText+edited.slice(span.start+span.length);
          return {description:f.description,plan:this.preview(path,edited)};
        });
        return {code:d.code,line:position.line+1,column:position.character+1,message:ts.flattenDiagnosticMessageText(d.messageText,'\n'),fixes};
      });
    }finally{service.dispose();}
  }
  documentation(path,target){
    if(!target.endsWith('.md'))throw Error('Expected Markdown destination');
    const items=this.exports(path);
    if(!items.length)throw Error('No exported functions');
    const lines=items.map(f=>'## `'+f.name+'('+f.parameters.join(', ')+')`\n\nReturn type: `'+f.returns+'`  \nSource line '+f.line);
    return this.preview(target,'# '+path+'\n\n'+lines.join('\n\n')+'\n');
  }
  tests(path,target,cases){
    if(!/\.[cm]?js$/.test(path)||!target.endsWith('.test.mjs')||!Array.isArray(cases)||!cases.length||cases.length>100)
      throw Error('Expected JavaScript and bounded test examples');
    const names=new Set(this.exports(path).map(f=>f.name));
    const spec=relative(dirname(this.#read(target).full),this.#read(path).full).split(sep).join('/');
    const encode=value=>{
      const json=JSON.stringify(value);
      if(json===undefined||json.length>16000)throw Error('Expected bounded JSON fixture');
      return 'JSON.parse('+JSON.stringify(json)+')';
    };
    const body=cases.map(({name,args,expected},i)=>{
      if(!names.has(name)||!Array.isArray(args))throw Error('Unknown export or invalid arguments');
      return 'test('+JSON.stringify(name+' #'+(i+1))+',async()=>{\n  assert.deepStrictEqual(await api['+
        JSON.stringify(name)+'](...'+encode(args)+'),'+encode(expected)+');\n});';
    });
    return this.preview(target,"import test from 'node:test';\nimport assert from 'node:assert/strict';\nimport * as api from "+
      JSON.stringify('./'+spec)+';\n'+body.join('\n')+'\n');
  }
}
