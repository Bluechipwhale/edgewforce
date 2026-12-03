import React,{useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import WeeklyOutletRoutes from '../src/components/field/WeeklyOutletRoutes.jsx';
import {api} from '../src/lib/api.js';
import './portal.css';
import ActivityBoundary from './ActivityBoundary';
function Portal(){
 const [user,setUser]=useState(null),[error,setError]=useState('');
 useEffect(()=>{api.get('/auth/me').then(u=>setUser(u.user||u)).catch(e=>setError(e.message));},[]);
 return <main className="surface-bg min-h-screen text-zinc-900 dark:text-zinc-100"><a href="/" className="inline-block m-4 text-orange-600">← Back to EdgeWForce</a>{user?<ActivityBoundary user={user}><WeeklyOutletRoutes user={user}/></ActivityBoundary>:<p className="p-6">{error?'Please sign in to the main app, then reopen Weekly outlet routes.':'Loading your workspace…'}</p>}</main>;
}
createRoot(document.getElementById('root')).render(<Portal/>);
