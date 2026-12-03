export const DAYS = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
export function coordinates(row) {
  const valid = v => v !== null && v !== undefined && String(v).trim() !== '' && Number.isFinite(Number(v));
  if (!valid(row.latitude) || !valid(row.longitude)) return null;
  const latitude=Number(row.latitude), longitude=Number(row.longitude);
  return Math.abs(latitude)<=90 && Math.abs(longitude)<=180 ? {latitude,longitude} : null;
}
export function km(a,b) {
  const rad=n=>n*Math.PI/180, dlat=rad(b.latitude-a.latitude), dlng=rad(b.longitude-a.longitude);
  const h=Math.sin(dlat/2)**2+Math.cos(rad(a.latitude))*Math.cos(rad(b.latitude))*Math.sin(dlng/2)**2;
  return 6371*2*Math.asin(Math.sqrt(Math.min(1,h)));
}
export function monday(value = new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Lagos',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0,10)!==value) throw new Error('Choose a valid week date.');
  const d=new Date(value+'T12:00:00Z'); d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7)); return d.toISOString().slice(0,10);
}
export function generateWeek(customers, maxHopKm=5) {
  const remaining=customers.filter(coordinates).map(c=>({...c,...coordinates(c)})).sort((a,b)=>a.latitude-b.latitude || a.longitude-b.longitude || String(a.id).localeCompare(String(b.id)));
  const days=DAYS.map(()=>[]);
  for(const day of days) {
    if(!remaining.length) break;
    let last=remaining.shift(); day.push(String(last.id));
    while(day.length<25 && remaining.length) {
      let best=0;
      for(let i=1;i<remaining.length;i++) if(km(last,remaining[i])<km(last,remaining[best])) best=i;
      if(km(last,remaining[best])>maxHopKm) break;
      last=remaining.splice(best,1)[0]; day.push(String(last.id));
    }
  }
  return days;
}
export function validateDays(days,customers) {
  if(!Array.isArray(days)||days.length!==6) throw new Error('A plan must contain Monday through Saturday.');
  const allowed=new Map(customers.map(c=>[String(c.id),c])), seen=new Set();
  return days.map(day=>{
    if(!Array.isArray(day)||day.length>25) throw new Error('Each day permits at most 25 outlets.');
    return day.map(id=>{
      const key=String(id), c=allowed.get(key);
      if(!c||!coordinates(c)) throw new Error('Every stop must be an assigned active outlet with valid GPS coordinates.');
      if(seen.has(key)) throw new Error('An outlet cannot appear twice in the same week.');
      seen.add(key); return key;
    });
  });
}
