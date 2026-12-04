import React,{useState} from 'react';
import {useActivityMonitor} from '../src/hooks/useActivityMonitor';
export default function ActivityBoundary({user,children}){
 const role=String(user?.role_code||'').toUpperCase();
 const monitored=!['FIELD_AGENT','SALES_AGENT','BRAND_AMBASSADOR','PROMOTER','SUPERVISOR'].includes(role);
 const {event,explain}=useActivityMonitor(monitored ? user.id : null);
 const [reason,setReason]=useState('Break'),[details,setDetails]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const submit=async e=>{e.preventDefault();if(!details.trim())return;setBusy(true);setError('');try{await explain(reason,details.trim());setDetails('');}catch(e){setError(e.message);}finally{setBusy(false);}};
 return <>{children}{event&&<div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/60 p-4"><form onSubmit={submit} role="dialog" aria-modal="true" aria-labelledby="activity-title" className="surface-card w-full max-w-lg rounded-xl border p-5 space-y-4"><h2 id="activity-title" className="text-xl font-bold">App activity check</h2><p>An app interaction gap has been flagged for HR review. This does not prove you stopped working. Please provide context before continuing.</p><label className="block">Activity category<select className="block w-full border rounded-lg p-2 surface-card" required value={reason} onChange={e=>setReason(e.target.value)}>{['Break','Meeting','Field Work','Reading/Research','System Issue','Other'].map(r=><option key={r}>{r}</option>)}</select></label><label className="block">Explanation (required)<textarea className="block w-full border rounded-lg p-2 surface-card" required maxLength={2000} value={details} onChange={e=>setDetails(e.target.value)}/></label>{error&&<p role="alert">{error}</p>}<button disabled={busy||!details.trim()} className="rounded-lg bg-orange-500 text-white px-4 py-2">{busy?'Submitting…':'Submit explanation'}</button></form></div>}</>;
}
