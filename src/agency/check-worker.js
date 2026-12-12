// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Load a trusted host module in a disposable thread, never model-provided code.
import {parentPort,workerData} from 'node:worker_threads';
const {check}=await import(workerData.module);
if(typeof check!=='function')throw Error('Missing check export');
parentPort.postMessage((await check(workerData.report))===true);
