// Standalone Linux hosting only. No web-accessible backup endpoint.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
const env=process.env;
const required=['BACKUP_ENGINE','BACKUP_TARGET_HOST','BACKUP_TARGET_USER','BACKUP_TARGET_DIR','BACKUP_SSH_KEY','BACKUP_KNOWN_HOSTS','BACKUP_ENCRYPTION_KEY','BACKUP_LOCK_FILE'];
for(const key of required)if(!env[key])throw new Error('Missing private setting: '+key);
if(!['mysql','postgres'].includes(env.BACKUP_ENGINE))throw new Error('BACKUP_ENGINE must be mysql or postgres.');
for(const key of ['BACKUP_TARGET_HOST','BACKUP_TARGET_USER'])if(!/^[a-zA-Z0-9._-]+$/.test(env[key]))throw new Error('Invalid '+key);
if(!/^\/[a-zA-Z0-9_./-]+$/.test(env.BACKUP_TARGET_DIR))throw new Error('Use a simple absolute private backup directory.');
if(env.BACKUP_TARGET_DIR.includes('public_html'))throw new Error('Backups must be outside public_html.');
if(env.BACKUP_ENCRYPTION_KEY.length<32)throw new Error('Use an encryption key of at least 32 characters.');
for(const key of ['BACKUP_SSH_KEY','BACKUP_KNOWN_HOSTS'])if(!fs.existsSync(env[key]))throw new Error(key+' file is missing.');
if(env.BACKUP_ENGINE==='mysql' && (!env.BACKUP_MYSQL_DEFAULTS || !env.MYSQL_DATABASE))throw new Error('MySQL needs a private BACKUP_MYSQL_DEFAULTS file and MYSQL_DATABASE.');
if(env.BACKUP_ENGINE==='postgres' && !env.PGSERVICE)throw new Error('PostgreSQL needs a private PGSERVICE connection configuration.');
const run=(command,args,{stdout,stdin}={})=>new Promise((resolve,reject)=>{
 const child=spawn(command,args,{env,stdio:[stdin?'pipe':'ignore',stdout??'ignore','pipe']});let error='';
 child.stderr.on('data',chunk=>{error+=chunk.toString();});
 child.on('error',reject);child.on('exit',code=>code===0?resolve():reject(new Error(command+' failed. Check the private server log.')));
 if(stdin)child.stdin.end(stdin);
});
if(process.argv.includes('--check')){console.log('Backup settings valid; no data was exported or transferred.');process.exit(0);}
const lock=fs.openSync(env.BACKUP_LOCK_FILE,'wx',0o600);
const stage=fs.mkdtempSync(path.join(os.tmpdir(),'edgewforce-backup-'));
try{
 fs.chmodSync(stage,0o700);
 const dump=path.join(stage,'database.dump'),fd=fs.openSync(dump,'w',0o600);
 try{
  if(env.BACKUP_ENGINE==='mysql')await run('mysqldump',['--defaults-extra-file='+env.BACKUP_MYSQL_DEFAULTS,'--single-transaction','--routines','--triggers','--events','--hex-blob','--',env.MYSQL_DATABASE],{stdout:fd});
  else await run('pg_dump',['--no-password','--format=custom'],{stdout:fd});
 }finally{fs.closeSync(fd);}
 const manifest={created_at:new Date().toISOString(),engine:env.BACKUP_ENGINE,source:env.BACKUP_SOURCE_NAME||'WhoGoHost EdgeWForce',uploadsIncluded:Boolean(env.BACKUP_UPLOADS_DIR)};
 fs.writeFileSync(path.join(stage,'manifest.json'),JSON.stringify(manifest,null,2),{mode:0o600});
 const archive=path.join(stage,'archive.tar.gz');
 const args=['-czf',archive,'-C',stage,'database.dump','manifest.json'];
 if(env.BACKUP_UPLOADS_DIR){const resolved=fs.realpathSync(env.BACKUP_UPLOADS_DIR);args.push('-C',path.dirname(resolved),path.basename(resolved));}
 await run('tar',args);
 const name='edgewforce-'+new Date().toISOString().replace(/[:.]/g,'-')+'.tar.gz.enc',encrypted=path.join(stage,name);
 await run('openssl',['enc','-aes-256-cbc','-salt','-pbkdf2','-iter','200000','-in',archive,'-out',encrypted,'-pass','env:BACKUP_ENCRYPTION_KEY']);
 const digest=createHash('sha256');for await(const chunk of fs.createReadStream(encrypted))digest.update(chunk);
 fs.writeFileSync(encrypted+'.sha256',digest.digest('hex')+'  '+name+'\n',{mode:0o600});
 const target=env.BACKUP_TARGET_DIR.replace(/\/$/,'');
 const quote=s=>'"'+s.replaceAll('\\','/').replaceAll('"','\\"')+'"';
 const batch=['put '+quote(encrypted)+' '+quote(target+'/'+name+'.part'),'rename '+quote(target+'/'+name+'.part')+' '+quote(target+'/'+name),'put '+quote(encrypted+'.sha256')+' '+quote(target+'/'+name+'.sha256')].join('\n')+'\n';
 await run('sftp',['-P',env.BACKUP_SSH_PORT||'22','-i',env.BACKUP_SSH_KEY,'-oBatchMode=yes','-oStrictHostKeyChecking=yes','-oUserKnownHostsFile='+env.BACKUP_KNOWN_HOSTS,'-b','-',env.BACKUP_TARGET_USER+'@'+env.BACKUP_TARGET_HOST],{stdin:batch});
 console.log('SUCCESS '+name+' archived to Hostinger at '+new Date().toISOString());
}finally{
 fs.closeSync(lock);fs.unlinkSync(env.BACKUP_LOCK_FILE);
 fs.rmSync(stage,{recursive:true,force:true});
}
