import React,{useState,useEffect,useRef} from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {api} from '../../lib/api';
import OutletRegistration from './OutletRegistration';
const DAYS=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
function RouteMap({stops}) {
 const ref=useRef(null);
 useEffect(()=>{
  const map=L.map(ref.current).setView([6.52,3.38],10),points=[];
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap contributors',maxZoom:19}).addTo(map);
  stops.forEach((c,i)=>{const point=[Number(c.latitude),Number(c.longitude)];points.push(point);const label=document.createElement('span');label.textContent=(i+1)+'. '+c.name;const icon=L.divIcon({className:'route-stop-icon',html:'<span style="display:block;background:#ea580c;color:white;text-align:center;border-radius:50%;border:2px solid white;line-height:26px">'+(i+1)+'</span>',iconSize:[30,30],iconAnchor:[15,15]});L.marker(point,{icon}).addTo(map).bindTooltip(label);});
  if(points.length){L.polyline(points,{color:'#f97316'}).addTo(map);map.fitBounds(L.latLngBounds(points),{padding:[30,30],maxZoom:16});}
  return ()=>map.remove();
 },[stops]);
 return <div ref={ref} className="h-80 rounded-xl border" aria-label="Ordered outlet map"/>;
}
export default function WeeklyOutletRoutes({user}) {
 const admin=['ADMIN','SUPER_ADMIN','IT_ADMIN','CEO','CTO'].includes(String(user?.role_code).toUpperCase());
 const [people,setPeople]=useState([]),[agent,setAgent]=useState(''),[week,setWeek]=useState(''),[plan,setPlan]=useState(null),[day,setDay]=useState(0),[draft,setDraft]=useState(null),[add,setAdd]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 const load=async()=>{setBusy(true);setError('');try{const q=new URLSearchParams();if(agent)q.set('agent_id',agent);if(week)q.set('week',week);const data=await api.get('/outlet-routes?'+q);setPlan(data);setDraft(data.days.map(d=>d.stops.map(c=>String(c.id))));setNotice('');}catch(e){setError(e.message);setPlan(null);}finally{setBusy(false);}};
 useEffect(()=>{if(admin)api.get('/outlet-routes/people').then(p=>{setPeople(p);if(p[0])setAgent(String(p[0].id));}).catch(e=>setError(e.message));},[admin]);
 useEffect(()=>{if(!admin||agent)load();},[agent,week]);
 const change=action=>{setDraft(old=>{const copy=old.map(d=>[...d]);action(copy);return copy;});setNotice('Unsaved changes');};
 const save=async()=>{setBusy(true);setError('');try{const data=await api.put('/outlet-routes',{agent_id:plan.agent.id,week:plan.week,revision:plan.revision,days:draft});setPlan(data);setDraft(data.days.map(d=>d.stops.map(c=>String(c.id))));setNotice('Published to the agent.');}catch(e){setError(e.message);}finally{setBusy(false);}};
 const outlets=new Map((plan?.outlets||[]).map(c=>[String(c.id),c])),stops=(draft?.[day]||[]).map(id=>outlets.get(id)).filter(Boolean),used=new Set(draft?.flat()||[]);
 const invalid=new Set((plan?.invalidGps||[]).map(c=>String(c.id)));
 return <div className="p-4 lg:p-8 space-y-5 max-w-7xl mx-auto">
  <header><h1 className="text-2xl font-bold">Weekly outlet routes</h1><p>Monday–Saturday · Up to 25 nearby assigned outlets per day</p></header>
  <div className="flex flex-wrap gap-3">{admin&&<label>Sales agent<select aria-label="Sales agent" value={agent} onChange={e=>setAgent(e.target.value)} className="block border rounded-lg p-2 surface-card">{people.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}<label>Week containing<input aria-label="Week containing" type="date" value={week} onChange={e=>setWeek(e.target.value)} className="block border rounded-lg p-2 surface-card"/></label><button disabled={busy} onClick={load}>Reload</button></div>
  {error&&<p role="alert" className="text-red-600">{error}</p>}{busy&&<p role="status">Loading…</p>}
  {plan&&draft&&<><OutletRegistration agentId={plan.agent.id} onCreated={load}/><div className="surface-card rounded-xl border p-4"><strong>{plan.agent.name} · Week of {plan.week}</strong><p>{plan.mode==='automatic'?'Automatic route':'Admin-published route'} · {used.size}/150 planned · {invalid.size} need GPS · {plan.staleStops} reassigned/invalid stops removed</p><p className="text-sm">Straight-line estimates, not road distances. Automatic daily clusters stop when the next outlet is over 5 km away. Check road access before travel.</p></div>
  <nav className="flex flex-wrap gap-2" aria-label="Route days">{DAYS.map((name,i)=><button key={name} onClick={()=>setDay(i)} aria-pressed={day===i} className={'rounded-lg border px-3 py-2 '+(day===i?'bg-orange-500 text-white':'surface-card')}>{name} · {draft[i].length}/25</button>)}</nav>
  <RouteMap stops={stops}/>{plan.days[day].warnings.map(w=><p key={w} className="text-amber-600">{w}</p>)}
  <ol className="space-y-2">{stops.map((c,i)=><li key={c.id} className="surface-card rounded-xl border p-3 flex flex-wrap items-center gap-3"><strong>{i+1}. {c.name}</strong><span className="text-sm flex-1">{c.address}</span><a className="text-orange-600" href={'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(c.latitude+','+c.longitude)} target="_blank" rel="noreferrer">Navigate</a>{admin&&<><button disabled={i===0} aria-label={'Move '+c.name+' up'} onClick={()=>change(d=>{[d[day][i-1],d[day][i]]=[d[day][i],d[day][i-1]];})}>↑</button><button disabled={i===stops.length-1} aria-label={'Move '+c.name+' down'} onClick={()=>change(d=>{[d[day][i+1],d[day][i]]=[d[day][i],d[day][i+1]];})}>↓</button><button className="text-red-600" onClick={()=>change(d=>d[day].splice(i,1))}>Remove</button></>}</li>)}</ol>
  {!stops.length&&<p>No eligible outlets for this day.</p>}
  {admin&&<div className="flex flex-wrap gap-3"><select aria-label="Outlet to add" className="border rounded-lg p-2 surface-card" value={add} onChange={e=>setAdd(e.target.value)}><option value="">Choose an unplanned outlet</option>{plan.outlets.filter(c=>!used.has(String(c.id))&&!invalid.has(String(c.id))).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select><button disabled={!add||draft[day].length>=25} onClick={()=>{change(d=>d[day].push(add));setAdd('');}}>Add to end</button><button disabled={busy} onClick={save} className="bg-orange-500 text-white rounded-lg px-4 py-2">Publish route order</button></div>}
  <p role="status">{notice}</p><details><summary>Unplanned outlets / GPS corrections ({plan.outlets.length-used.size})</summary>{plan.outlets.filter(c=>!used.has(String(c.id))).map(c=><p key={c.id}>{c.name} — {invalid.has(String(c.id))?'GPS correction required in Customer Directory':'Available to schedule'}</p>)}</details>
  </>}
 </div>;
}
