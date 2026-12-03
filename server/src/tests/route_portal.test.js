import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import {installOutletRoutePortal} from '../routes/installOutletRoutePortal.js';
test('portal deployment preserves the existing page and keeps route data authenticated',async()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'route-portal-test-'));
 fs.mkdirSync(path.join(root,'client/dist'),{recursive:true});fs.mkdirSync(path.join(root,'client/route-dist'),{recursive:true});
 fs.writeFileSync(path.join(root,'client/dist/index.html'),'<html><body><main>Existing workspace</main></body></html>');
 fs.writeFileSync(path.join(root,'client/route-dist/index.html'),'<html><body>Route portal</body></html>');
 const app=express();await installOutletRoutePortal(app,root);
 const server=app.listen(0,'127.0.0.1');
 await new Promise(resolve=>server.once('listening',resolve));
 try{
  const origin='http://127.0.0.1:'+server.address().port;
  const home=await fetch(origin+'/'),html=await home.text();
  assert.equal(home.status,200);assert.match(html,/Existing workspace/);assert.match(html,/Weekly outlet routes/);
  const page=await fetch(origin+'/weekly-outlet-routes/');
  assert.equal(page.status,200);assert.match(await page.text(),/Route portal/);
  assert.equal((await fetch(origin+'/api/outlet-routes')).status,401);
 }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));fs.rmSync(root,{recursive:true,force:true});}
});
