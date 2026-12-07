import { readFileSync, writeFileSync } from 'node:fs';
const v = JSON.parse(readFileSync('package.json', 'utf8')).version;
const code = Number(process.env.GITHUB_RUN_NUMBER || 1);
const p = 'android/app/build.gradle';
let s = readFileSync(p, 'utf8');
s = s.replace(/versionCode \d+/, `versionCode ${code}`).replace(/versionName "[^"]*"/, `versionName "${v}"`);
writeFileSync(p, s);
console.log('version', v, code);
