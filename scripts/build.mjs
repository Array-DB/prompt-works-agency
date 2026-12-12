// Native ESM distribution. Validate entry points and package contents before packing.
import {readFileSync,accessSync} from 'node:fs';
const pkg=JSON.parse(readFileSync('package.json'));
const lock=JSON.parse(readFileSync('package-lock.json'));
if(lock.version!==pkg.version || lock.packages[''].version!==pkg.version)throw Error('Version mismatch');
for(const path of [...pkg.files,...Object.values(pkg.bin),pkg.exports['./integration'].types])accessSync(path);
for(const entry of Object.keys(pkg.exports))await import(pkg.name+entry.slice(1));
console.log('Validated exports and distribution paths',pkg.version);
