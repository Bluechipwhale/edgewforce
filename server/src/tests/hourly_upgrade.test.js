import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
test('hourly upgrade changes the actual timer, response policy and explanation check, retaining rollback copy',async()=>{
 const directory=fs.mkdtempSync(path.join(os.tmpdir(),'hourly-upgrade-test-')),root=path.join(directory,'app');
 const target=path.join(root,'server/src/services/activityService.js');
 fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(path.join(root,'package.json'),'{"type":"module"}');
 const original="export const ACTIVITY_THRESHOLD_SECONDS = 600;\nexport const policy={threshold_seconds: 600};\nexport const triggers=(now,lastActivity)=>!(now - lastActivity < 600000);\nexport function validate(reason,details){if (!reason || reason.length > 100 || details.length > 2000) throw Error('invalid');}\n";
 fs.writeFileSync(target,original);
 try{
  const script=fileURLToPath(new URL('../../../deploy/upgrade-hourly-activity.mjs',import.meta.url));
  const result=JSON.parse(execFileSync(process.execPath,[script,root],{encoding:'utf8'}));
  const upgraded=await import(pathToFileURL(target).href);
  assert.equal(upgraded.ACTIVITY_THRESHOLD_SECONDS,3600);assert.equal(upgraded.policy.threshold_seconds,3600);
  assert.equal(upgraded.triggers(3599999,0),false);assert.equal(upgraded.triggers(3600000,0),true);
  assert.throws(()=>upgraded.validate('Meeting',''));assert.doesNotThrow(()=>upgraded.validate('Meeting','Client meeting'));
  assert.equal(fs.readFileSync(result.backup,'utf8'),original);
  assert.ok(fs.existsSync(path.join(root,'tmp/restart.txt')));
 }finally{fs.rmSync(directory,{recursive:true,force:true});}
});
