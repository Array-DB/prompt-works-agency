import {fileURLToPath} from 'node:url';
import {acceptanceReport} from './acceptance.mjs';
console.log(JSON.stringify(await acceptanceReport(fileURLToPath(new URL('../',import.meta.url))),null,2));
