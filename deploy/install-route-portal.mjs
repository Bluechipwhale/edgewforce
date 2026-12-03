// Run from a private staging directory next to the existing application.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
const stage=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const root=fs.realpathSync(process.argv[2]||'');
if(!fs.existsSync(path.join(root,'server/src/index.js')))throw new Error('Expected an existing EdgeWForce application directory.');
const require=createRequire(path.join(root,'package.json'));
require('dotenv').config({path:path.join(root,'.env'),quiet:true});
if(process.env.DATA_BACKEND!=='mysql')throw new Error('This installer is only for the verified standalone MySQL deployment.');
const indexPath=path.join(root,'server/src/index.js'),before=fs.readFileSync(indexPath,'utf8');
if(before.includes('installOutletRoutePortal'))throw new Error('The portal is already installed. Review its version before replacing it.');
const marker="app.use('/api/auth',";
if(!before.includes(marker))throw new Error('Runtime entry point differs; no files were changed.');
const files=['server/src/utils/outletRouting.js','server/src/services/outletRouteService.js','server/src/routes/outletRouteRoutes.js','server/src/routes/installOutletRoutePortal.js'];
const manifestFile=path.join(stage,'deploy/expected-runtime-sha256.json');
if(fs.existsSync(manifestFile)){
 const expected=JSON.parse(fs.readFileSync(manifestFile,'utf8'));
 for(const [file,hash]of Object.entries(expected)){
  if(createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex')!==hash)throw new Error('Runtime changed after review: '+file+'. No files were changed.');
  if(file!=='server/src/index.js')files.push(file);
 }
}
if(!fs.existsSync(path.join(root,'server/src/utils/id.js')))files.push('server/src/utils/id.js');
for(const file of files)if(!fs.existsSync(path.join(stage,file)))throw new Error('Incomplete update package.');
const stamp=new Date().toISOString().replace(/[:.]/g,'-');
const backup=path.join(path.dirname(root),'edgewforce-release-backups','weekly-routes-'+stamp);
fs.mkdirSync(backup,{recursive:true,mode:0o700});
fs.copyFileSync(indexPath,path.join(backup,'index.js.before'));
const existing=files.filter(file=>fs.existsSync(path.join(root,file)));
for(const file of existing){const target=path.join(backup,file);fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(path.join(root,file),target);}
execFileSync('tar',['-czf',path.join(backup,'runtime-before.tar.gz'),'-C',root,'server/src/index.js','client/dist',...existing]);
const {mysqlConfiguration}=await import(pathToFileURL(path.join(root,'server/src/config/mysqlDatabase.js')));
const mysql=require('mysql2/promise'),connection=await mysql.createConnection(mysqlConfiguration());
let entryChanged=false,runtimeDb=null;
try {
 const [{n:customersBefore}]=await connection.query('SELECT COUNT(*) AS n FROM customers').then(([rows])=>rows);
 const [{n:staffBefore}]=await connection.query('SELECT COUNT(*) AS n FROM employees').then(([rows])=>rows);
 const defaults=path.join(backup,'dump-client.cnf');
 const q=v=>'"'+String(v).replaceAll('\\','\\\\').replaceAll('"','\\"').replaceAll('\n','\\n')+'"';
 fs.writeFileSync(defaults,'[client]\nhost='+q(process.env.MYSQL_HOST||'127.0.0.1')+'\nport='+Number(process.env.MYSQL_PORT||3306)+'\nuser='+q(process.env.MYSQL_USER)+'\npassword='+q(process.env.MYSQL_PASSWORD)+'\n',{mode:0o600});
 const out=fs.openSync(path.join(backup,'database-before.sql'),'w',0o600);
 try{execFileSync('mysqldump',['--defaults-extra-file='+defaults,'--single-transaction','--no-tablespaces','--',process.env.MYSQL_DATABASE],{stdio:['ignore',out,'pipe']});}
 finally{fs.closeSync(out);fs.unlinkSync(defaults);}
 await connection.query(fs.readFileSync(path.join(stage,'deploy/mysql-outlet-routes.sql'),'utf8'));
 const [columns]=await connection.query('SHOW COLUMNS FROM sales_route_plans');
 for(const name of ['id','company_id','agent_id','week_start','days','revision','updated_by','updated_at'])if(!columns.some(c=>c.Field===name))throw new Error('Incompatible existing route table. No app entry point was changed.');
 for(const file of files){const to=path.join(root,file);fs.mkdirSync(path.dirname(to),{recursive:true});fs.copyFileSync(path.join(stage,file),to);}
 fs.cpSync(path.join(stage,'client/route-dist'),path.join(root,'client/route-dist'),{recursive:true});
 const after="import {installOutletRoutePortal} from './routes/installOutletRoutePortal.js';\n"+before.replace(marker,"await installOutletRoutePortal(app, path.resolve(__dirname, '../..'));\n"+marker);
 fs.writeFileSync(indexPath,after);entryChanged=true;
 execFileSync(process.execPath,['--check',indexPath],{stdio:'pipe'});
 const {installOutletRoutePortal}=await import(pathToFileURL(path.join(root,'server/src/routes/installOutletRoutePortal.js')));
 await installOutletRoutePortal(require('express')(),root);
 const {db}=await import(pathToFileURL(path.join(root,'server/src/config/database.js')));
 runtimeDb=db;
 const {outletRouteService}=await import(pathToFileURL(path.join(root,'server/src/services/outletRouteService.js')));
 const sample=(await db.find('employees',{}, {limit:1}))[0];
 let sampleStops=null;
 if(sample){
  const route=await outletRouteService.read({company_id:sample.company_id,role_code:'ADMIN'},{agent_id:sample.uuid||sample.id});
  sampleStops=route.days.reduce((n,d)=>n+d.stops.length,0);
 }
 const [{n:customersAfter}]=await connection.query('SELECT COUNT(*) AS n FROM customers').then(([rows])=>rows);
 const [{n:staffAfter}]=await connection.query('SELECT COUNT(*) AS n FROM employees').then(([rows])=>rows);
 if(customersBefore!==customersAfter||staffBefore!==staffAfter)throw new Error('Record count changed during installation; inspect before restarting.');
 fs.mkdirSync(path.join(root,'tmp'),{recursive:true});fs.writeFileSync(path.join(root,'tmp/restart.txt'),new Date().toISOString());
 console.log(JSON.stringify({installed:true,customers:customersAfter,staff:staffAfter,sampleStops,backup,portal:'/weekly-outlet-routes/'}));
}catch(error){
 if(entryChanged)fs.copyFileSync(path.join(backup,'index.js.before'),indexPath);
 for(const file of existing)fs.copyFileSync(path.join(backup,file),path.join(root,file));
 console.error('Installation stopped; original entry point preserved. '+error.message);process.exitCode=1;
}finally{await runtimeDb?.close?.();await connection.end();}
