import { db, supabaseAdmin, supabase } from '../config/database.js';
import { employeeRef, findEmployeeByAnyId, userRef } from '../utils/id.js';
import { coordinates, generateWeek, validateDays, monday, km, DAYS } from '../utils/outletRouting.js';
export const canEditRoutes = u => ['ADMIN','SUPER_ADMIN','IT_ADMIN','CEO','CTO'].includes(String(u?.role_code).toUpperCase());
const fail=(message,status=400)=>{throw Object.assign(new Error(message),{status});};
export function createOutletRouteService(database=db, cloud=supabaseAdmin||supabase) {
  async function context(user,agentId) {
    if(!user.company_id) fail('Company context required.',403);
    const own=user.employee && employeeRef(user.employee);
    if(!canEditRoutes(user) && (!own || (agentId && ![own,user.employee.id].some(id=>String(id)===String(agentId))))) fail('You may only view your own route.',403);
    const agent=await findEmployeeByAnyId(database,agentId||own,user.company_id);
    if(!agent) fail('Agent not found in your company.',404);
    const aliases=[agent.id,agent.uuid,agent.auth_user_id].filter(Boolean).map(String);
    const customers=(await database.find('customers',{company_id:Number(user.company_id)})).filter(c=>aliases.includes(String(c.assigned_agent_id)) && !['inactive','deleted','archived'].includes(String(c.status).toLowerCase()));
    return {agent,customers,agentKey:String(employeeRef(agent))};
  }
  return {
    async people(user) {
      if(!canEditRoutes(user)) return [];
      return (await database.find('employees',{company_id:Number(user.company_id)})).filter(e=>String(e.status).toLowerCase()==='active').map(e=>({id:employeeRef(e),name:[e.first_name,e.last_name].filter(Boolean).join(' ')}));
    },
    async read(user,query={}) {
      const {agent,customers,agentKey}=await context(user,query.agent_id);
      const week=monday(query.week), id=[user.company_id,agentKey,week].join(':');
      const saved=await database.findById('sales_route_plans',id);
      const generated=generateWeek(customers);
      // Removed/reassigned outlets cannot leak through an old saved plan.
      const eligible=new Map(customers.filter(coordinates).map(c=>[String(c.id),c]));
      const source=saved?.days || generated;
      const days=source.map((ids,index)=>{
        const stops=ids.filter(id=>eligible.has(String(id))).map(id=>eligible.get(String(id)));
        let distanceKm=0;const warnings=[];
        stops.forEach((s,i)=>{if(i){const gap=km(coordinates(stops[i-1]),coordinates(s));distanceKm+=gap;if(gap>5)warnings.push('Long gap before stop '+(i+1)+': '+gap.toFixed(1)+' km');}});
        return {name:DAYS[index],stops,distanceKm,warnings};
      });
      const used=new Set(days.flatMap(d=>d.stops.map(c=>String(c.id))));
      return {id,agent:{id:agentKey,name:[agent.first_name,agent.last_name].filter(Boolean).join(' ')},week,days,revision:saved?.revision||0,mode:saved?'admin_saved':'automatic',canEdit:canEditRoutes(user),outlets:customers,unplanned:customers.filter(c=>!used.has(String(c.id))),invalidGps:customers.filter(c=>!coordinates(c)),staleStops:source.flat().filter(id=>!eligible.has(String(id))).length};
    },
    async save(user,input) {
      if(!canEditRoutes(user)) fail('Only administrators can edit routes.',403);
      const {customers,agentKey}=await context(user,input.agent_id);
      const week=monday(input.week),days=validateDays(input.days,customers),id=[user.company_id,agentKey,week].join(':');
      const revision=Number(input.revision);
      if(!Number.isInteger(revision)||revision<0) fail('Reload the route before saving.');
      const row={id,company_id:Number(user.company_id),agent_id:agentKey,week_start:week,days,revision:revision+1,updated_by:String(userRef(user)),updated_at:new Date().toISOString()};
      if(cloud) {
        const {error}=await cloud.rpc('save_sales_route_plan',{p_record:row,p_revision:revision});
        if(error) fail(error.message,409);
      } else {
        await database.transaction(async()=>{
          const old=await database.findById('sales_route_plans',id);
          if((old?.revision||0)!==revision) fail('Another administrator changed this plan. Reload before saving.',409);
          if(old)await database.update('sales_route_plans',id,row);else await database.insert('sales_route_plans',row);
        });
      }
      return this.read(user,{agent_id:agentKey,week});
    }
  };
}
export const outletRouteService=createOutletRouteService();
