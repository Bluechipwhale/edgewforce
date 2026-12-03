import React,{useState} from 'react';
import {api} from '../../lib/api';
export default function OutletRegistration({agentId,onCreated}) {
 const [open,setOpen]=useState(false),[form,setForm]=useState({name:'',address:'',phone:'',contact_person:''}),[gps,setGps]=useState(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const capture=()=>{
  setMessage('');setGps(null);
  if(!navigator.geolocation){setMessage('This browser cannot capture GPS. Use a GPS-enabled device at the outlet.');return;}
  setBusy(true);navigator.geolocation.getCurrentPosition(p=>{
   setBusy(false);
   if(p.coords.accuracy>100){setMessage('GPS accuracy is over 100 m. Move to an open area and capture again.');return;}
   setGps({latitude:p.coords.latitude,longitude:p.coords.longitude,accuracy:p.coords.accuracy,capturedAt:Date.now()});
  },e=>{setBusy(false);setMessage('GPS could not be captured: '+e.message);},{enableHighAccuracy:true,maximumAge:0,timeout:20000});
 };
 const submit=async e=>{
  e.preventDefault();setMessage('');
  if(!gps||Date.now()-gps.capturedAt>120000){setMessage('Capture fresh GPS at this outlet before saving.');return;}
  setBusy(true);
  try{await api.post('/customers',{...form,latitude:gps.latitude,longitude:gps.longitude,assigned_agent_id:agentId});setForm({name:'',address:'',phone:'',contact_person:''});setGps(null);setMessage('Outlet registered and assigned. It is available in the automatic plan or the admin’s unplanned list.');await onCreated?.();}
  catch(e){setMessage(e.message);}finally{setBusy(false);}
 };
 return <section className="surface-card rounded-xl border p-4 space-y-3"><button onClick={()=>setOpen(!open)} aria-expanded={open} className="bg-orange-500 text-white rounded-lg px-4 py-2">{open?'Close registration':'Register an outlet'}</button>
 {open&&<form onSubmit={submit} className="grid gap-3 md:grid-cols-2">
  <p className="md:col-span-2">Stand at the outlet and capture GPS. The outlet will be assigned to the selected sales agent.</p>
  {['name','address','phone','contact_person'].map(key=><label key={key} className="text-sm">{({name:'Outlet name',address:'Physical address',phone:'Phone (optional)',contact_person:'Contact person (optional)'})[key]}<input className="block w-full border rounded-lg p-2 surface-card" required={key==='name'||key==='address'} value={form[key]} onChange={e=>setForm({...form,[key]:e.target.value})}/></label>)}
  <button type="button" disabled={busy} onClick={capture} className="border rounded-lg px-3 py-2">Capture outlet GPS</button><p>{gps?gps.latitude.toFixed(6)+', '+gps.longitude.toFixed(6)+' · ±'+Math.round(gps.accuracy)+' m':'GPS not yet captured'}</p>
  <button type="submit" disabled={busy||!gps||!agentId} className="bg-orange-500 text-white rounded-lg px-4 py-2">{busy?'Working…':'Save assigned outlet'}</button>
 </form>}
 {message&&<p role="status">{message}</p>}</section>;
}
