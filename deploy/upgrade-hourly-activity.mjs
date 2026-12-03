import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
const root=fs.realpathSync(process.argv[2]||'');
const file=path.join(root,'server/src/services/activityService.js'),original=fs.readFileSync(file,'utf8');
const old=/export const ACTIVITY_THRESHOLD_SECONDS\s*=\s*600\s*;/g;
if(/export const ACTIVITY_THRESHOLD_SECONDS\s*=\s*3600\s*;/.test(original)){console.log('Activity threshold already 3600 seconds.');process.exit(0);}
if([...original.matchAll(old)].length!==1)throw new Error('Unknown activity policy; no changes made.');
const directory=path.join(path.dirname(root),'edgewforce-release-backups');
fs.mkdirSync(directory,{recursive:true,mode:0o700});
const stamp=new Date().toISOString().replace(/[:.]/g,'-'),backup=path.join(directory,'activity-before-hourly-'+stamp+'.js');
fs.copyFileSync(file,backup);fs.chmodSync(backup,0o600);
const pending=path.join(path.dirname(file),'.activity-hourly-'+stamp+'.js');
const updated=original.replace(old,'export const ACTIVITY_THRESHOLD_SECONDS = 3600;')
 .replace(/threshold_seconds:\s*600\b/g,'threshold_seconds: ACTIVITY_THRESHOLD_SECONDS')
 .replace(/now - lastActivity < 600000/g,'now - lastActivity < ACTIVITY_THRESHOLD_SECONDS * 1000')
 .replace(/Math\.max\(600,/g,'Math.max(ACTIVITY_THRESHOLD_SECONDS,')
 .replaceAll('10 minutes','60 minutes')
 .replace('if (!reason || reason.length > 100 || details.length > 2000)', 'if (!reason || !details || reason.length > 100 || details.length > 2000)')
 .replace('Choose an activity category and keep the explanation under 2,000 characters.', 'Choose an activity category and provide an explanation under 2,000 characters.');
if(updated.includes('now - lastActivity < 600000'))throw new Error('Activity policy could not be upgraded completely.');
fs.writeFileSync(pending,updated);
execFileSync(process.execPath,['--check',pending],{stdio:'pipe'});
fs.renameSync(pending,file);
fs.mkdirSync(path.join(root,'tmp'),{recursive:true});fs.writeFileSync(path.join(root,'tmp/restart.txt'),new Date().toISOString());
console.log(JSON.stringify({thresholdSeconds:3600,backup,restartRequested:true}));
