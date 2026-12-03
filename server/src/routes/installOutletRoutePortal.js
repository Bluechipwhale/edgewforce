import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import routes from './outletRouteRoutes.js';
export async function installOutletRoutePortal(app,appRoot) {
 if(process.env.DATA_BACKEND==='mysql') {
  const {mysqlSchema}=await import('../config/mysqlSchema.js');
  mysqlSchema.sales_route_plans={primaryKey:'id',columns:{
   id:{type:'string',format:'text'},company_id:{type:'integer'},agent_id:{type:'string'},
   week_start:{type:'string',format:'date'},days:{format:'jsonb'},
   revision:{type:'integer'},updated_by:{type:'string'},updated_at:{type:'string',format:'timestamp with time zone',default:'now()'}
  }};
 }
 app.use('/api/outlet-routes',routes);
 app.use('/weekly-outlet-routes',express.static(path.join(appRoot,'client/route-dist'),{index:'index.html',setHeaders:res=>res.setHeader('Cache-Control','no-cache')}));
 app.get('/',(req,res,next)=>{
  const index=path.join(appRoot,'client/dist/index.html');
  if(!fs.existsSync(index))return next();
  const link='<a href="/weekly-outlet-routes/" style="position:fixed;z-index:9999;right:16px;bottom:88px;background:#ea580c;color:white;padding:12px 16px;border-radius:24px;font:600 14px system-ui;text-decoration:none;box-shadow:0 4px 14px #0003">Weekly outlet routes ↗</a>';
  res.set('Cache-Control','no-store').type('html').send(fs.readFileSync(index,'utf8').replace('</body>',link+'</body>'));
 });
}
