'use client';
import { useEffect, useState } from 'react';

const roles = ['dispatcher','driver','warehouse_operator','customer','fleet_admin'] as const;
type Shipment = {id:string;tracking_code:string;status:string;origin:{label:string};destination:{label:string};weight_kg:string;created_at:string};
type Vehicle = {id:string;registration:string;capacity_kg:string;active:boolean;open_maintenance:string};
const api = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
const labels: Record<string,string> = {created:'Ready to plan',planned:'Planned',assigned:'Assigned',picked_up:'Picked up',in_transit:'In transit',delivered:'Delivered',failed:'Needs attention',cancelled:'Cancelled'};
const roleNames: Record<string,string> = {dispatcher:'Dispatcher',driver:'Driver',warehouse_operator:'Warehouse Operator',customer:'Customer',fleet_admin:'Fleet Admin'};

export default function Home() {
  const [role,setRole]=useState<typeof roles[number]>('dispatcher');
  const [token,setToken]=useState(''); const [items,setItems]=useState<Shipment[]>([]); const [vehicles,setVehicles]=useState<Vehicle[]>([]); const [locations,setLocations]=useState<Record<string,string>>({}); const [error,setError]=useState(''); const [busy,setBusy]=useState(false);
  const [optResult,setOptResult]=useState<{ordered_stops?:{stop_id:string;label?:string}[];total_distance_km?:number;estimated_minutes?:number}|null>(null);
  async function load(selected=role) {
    setBusy(true); setError('');
    try {
      const session=await fetch(`${api}/dev/session`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({role:selected})});
      if(!session.ok) throw new Error('Could not open the local demo session. Start the API and load the sample data.');
      const auth=await session.json(); setToken(auth.accessToken);
      const response=await fetch(`${api}/shipments?limit=50`,{headers:{authorization:`Bearer ${auth.accessToken}`}});
      if(!response.ok) throw new Error('Shipment list is unavailable. Check API and database health.');
      setItems((await response.json()).data);
      if(selected==='fleet_admin') {
        const fleet=await fetch(`${api}/fleet/vehicles`,{headers:{authorization:`Bearer ${auth.accessToken}`}});
        if(!fleet.ok) throw new Error('Fleet records are unavailable.');
        setVehicles((await fleet.json()).data);
      } else setVehicles([]);
    } catch(e) { setError(e instanceof Error ? e.message : 'Unexpected error'); }
    finally { setBusy(false); }
  }
  useEffect(()=>{void load('dispatcher');},[]);
  useEffect(()=>{
    if(role!=='customer'||!token) return;
    let live=true;
    void Promise.all(items.map(async shipment=>{
      const response=await fetch(`${api}/shipments/${shipment.id}/location`,{headers:{authorization:`Bearer ${token}`}});
      if(!response.ok) return [shipment.id,'Awaiting first GPS update'] as const;
      const body=await response.json();
      return [shipment.id,`${Number(body.data.latitude).toFixed(4)}, ${Number(body.data.longitude).toFixed(4)}`] as const;
    })).then(rows=>{if(live)setLocations(Object.fromEntries(rows));});
    return ()=>{live=false;};
  },[items,role,token]);
  async function advanceDriverTask(shipment:Shipment) {
    const next:Record<string,string>={assigned:'picked_up',picked_up:'in_transit',in_transit:'delivered'};
    const status=next[shipment.status]; if(!status||!token)return;
    setBusy(true);setError('');
    try {
      const response=await fetch(`${api}/shipments/${shipment.id}/events`,{method:'POST',headers:{authorization:`Bearer ${token}`,'content-type':'application/json'},body:JSON.stringify({eventId:crypto.randomUUID(),status,occurredAt:new Date().toISOString()})});
      if(!response.ok){const body=await response.json();throw new Error(body.error?.message||'Could not update this delivery.');}
      await load(role);
    } catch(e){setError(e instanceof Error?e.message:'Unexpected error');setBusy(false);}
  }
  async function optimizeRoutes() {
    if(!token||items.length===0)return;
    setBusy(true);setError('');
    try {
      const stops=items.slice(0,5).map((s,idx)=>({stop_id:s.tracking_code,latitude:12.9716+(idx*0.02),longitude:77.5946+(idx*0.015),demand_kg:Number(s.weight_kg)||10}));
      const response=await fetch(`${api}/routes/optimize`,{method:'POST',headers:{authorization:`Bearer ${token}`,'content-type':'application/json'},body:JSON.stringify({depot:{latitude:12.9716,longitude:77.5946},vehicle_capacity_kg:5000,stops})});
      if(!response.ok)throw new Error('Route optimization service unavailable.');
      const body=await response.json();
      setOptResult(body.data);
    } catch(e){setError(e instanceof Error?e.message:'Unexpected error');}
    finally{setBusy(false);}
  }
  const active=items.filter(s=>['assigned','picked_up','in_transit'].includes(s.status)).length;
  const delivered=items.filter(s=>s.status==='delivered').length;
  if(role!=='dispatcher') return <main className="shell"><aside className="rail"><div className="brand"><span className="brand-icon">R</span><span>Route<span className="brand-light">Sphere</span></span></div><div className="rail-label">WORKSPACE</div><div className="nav active">◫ <span>{roleNames[role]} home</span></div><div className="rail-bottom"><div className="avatar">RS</div><div><b>RouteSphere Demo</b><small>Training workspace</small></div></div></aside><section className="content"><header className="topbar"><div className="crumb">Operations <span>/</span> {roleNames[role]}</div><div className="demo-pill"><i/> SYNTHETIC DEMO DATA</div></header><div className="intro"><div><p className="eyebrow">ROLE WORKSPACE <span>•</span> BENGALURU REGION</p><h1>{roleNames[role]} workspace</h1><p className="sub">Role-scoped operational tools using the RouteSphere API.</p></div><label className="role-label">PREVIEW AS<select value={role} onChange={e=>{const value=e.target.value as typeof role;setRole(value);void load(value);}}>{roles.map(r=><option key={r} value={r}>{r.replaceAll('_',' ')}</option>)}</select></label></div>{error&&<div className="alert" role="alert">{error}</div>}
    {role==='driver'&&<section className="panel role-panel"><div className="panel-head"><div><h2>My assigned stops</h2><p>Only shipments assigned to this demo driver appear here.</p></div><button className="outline" onClick={()=>void load()} disabled={busy}>↻ Refresh</button></div><div className="role-cards">{items.map(s=><article className="role-card" key={s.id}><div className="role-card-top"><strong>{s.tracking_code}</strong><span className={`badge ${s.status}`}><i/>{labels[s.status]||s.status}</span></div><p>{s.origin.label} <span className="muted">→</span> {s.destination.label}</p><small>{Number(s.weight_kg).toLocaleString()} kg</small>{['assigned','picked_up','in_transit'].includes(s.status)&&<button className="primary-action" disabled={busy} onClick={()=>void advanceDriverTask(s)}>{s.status==='assigned'?'Confirm pickup':s.status==='picked_up'?'Start delivery':'Mark delivered'} →</button>}</article>)}{items.length===0&&<p className="empty">No active stops are assigned to this driver.</p>}</div></section>}
    {role==='warehouse_operator'&&<section className="panel role-panel"><div className="panel-head"><div><h2>Warehouse queue</h2><p>Shipments ready to plan or stage for dispatch.</p></div><span className="count-chip">{items.filter(s=>['created','planned'].includes(s.status)).length} ready</span></div><div className="table-wrap"><table><thead><tr><th>TRACKING ID</th><th>ORIGIN</th><th>DESTINATION</th><th>WEIGHT</th><th>STATUS</th></tr></thead><tbody>{items.filter(s=>['created','planned','assigned'].includes(s.status)).map(s=><tr key={s.id}><td className="tracking">{s.tracking_code}</td><td>{s.origin.label}</td><td>{s.destination.label}</td><td>{Number(s.weight_kg).toLocaleString()} kg</td><td><span className={`badge ${s.status}`}><i/>{labels[s.status]}</span></td></tr>)}</tbody></table></div></section>}
    {role==='customer'&&<section className="panel role-panel"><div className="panel-head"><div><h2>Track my shipments</h2><p>This view is limited to shipments owned by the signed-in demo customer.</p></div></div><div className="role-cards">{items.map(s=><article className="role-card" key={s.id}><div className="role-card-top"><strong>{s.tracking_code}</strong><span className={`badge ${s.status}`}><i/>{labels[s.status]}</span></div><p>{s.origin.label} <span className="muted">→</span> {s.destination.label}</p><small>Latest GPS: {locations[s.id]||'Checking location…'}</small></article>)}{items.length===0&&<p className="empty">No shipments are linked to this customer account.</p>}</div></section>}
    {role==='fleet_admin'&&<section className="panel role-panel"><div className="panel-head"><div><h2>Fleet availability</h2><p>Vehicles and open maintenance records.</p></div><span className="count-chip">{vehicles.length} vehicles</span></div><div className="role-cards">{vehicles.map(v=><article className="role-card" key={v.id}><div className="role-card-top"><strong>{v.registration}</strong><span className={`badge ${v.active?'delivered':'failed'}`}><i/>{v.active?'Available':'Inactive'}</span></div><p>Rated capacity <b>{Number(v.capacity_kg).toLocaleString()} kg</b></p><small>{v.open_maintenance} open maintenance records</small></article>)}{vehicles.length===0&&<p className="empty">No vehicles are available.</p>}</div></section>}
    <footer>Role access is checked by the API. Map, GPS samples, and provider integrations use synthetic demo data.</footer></section></main>;
  return <main className="shell">
    <aside className="rail"><div className="brand"><span className="brand-icon">R</span><span>Route<span className="brand-light">Sphere</span></span></div><div className="rail-label">WORKSPACE</div><div className="nav active">◫ <span>Overview</span></div><div className="nav">⇄ <span>Shipments</span></div><div className="nav">⌖ <span>Live tracking</span></div><div className="nav">▧ <span>Routes & dispatch</span></div><div className="nav">▤ <span>Fleet</span></div><div className="rail-bottom"><div className="avatar">RS</div><div><b>RouteSphere Demo</b><small>Training workspace</small></div></div></aside>
    <section className="content"><header className="topbar"><div className="crumb">Operations <span>/</span> Overview</div><div className="demo-pill"><i/> SYNTHETIC DEMO DATA</div></header>
      <div className="intro"><div><p className="eyebrow">SATURDAY, 05 DECEMBER 2026 <span>•</span> BENGALURU REGION</p><h1>Good morning, {roleNames[role]}</h1><p className="sub">Your logistics operation at a glance.</p></div><label className="role-label">PREVIEW AS<select value={role} onChange={e=>{const value=e.target.value as typeof role;setRole(value);void load(value);}}>{roles.map(r=><option key={r} value={r}>{r.replaceAll('_',' ')}</option>)}</select></label></div>
      <div className="stats"><article><span className="stat-icon blue">▦</span><div><small>TOTAL SHIPMENTS</small><strong>{items.length}</strong><em>in current view</em></div><span className="stat-arrow">↗</span></article><article><span className="stat-icon amber">◷</span><div><small>IN PROGRESS</small><strong>{active}</strong><em>active deliveries</em></div><span className="stat-arrow">↗</span></article><article><span className="stat-icon green">✓</span><div><small>DELIVERED</small><strong>{delivered}</strong><em>completed</em></div><span className="stat-arrow">↗</span></article><article><span className="stat-icon violet">⌖</span><div><small>FLEET STATUS</small><strong>Ready</strong><em>demo fleet online</em></div><span className="signal">●</span></article></div>
      <section className="panel map-panel"><div className="panel-head"><div><h2>Live operations</h2><p>Shipment activity across the region</p></div><div style={{display:'flex',gap:'8px'}}><button className="outline" onClick={()=>void optimizeRoutes()} disabled={busy||items.length===0}>⚡ Optimize Route</button><button className="outline" onClick={()=>void load()} disabled={busy}>{busy?'Refreshing…':'↻ \u00a0 Refresh'}</button></div></div>{optResult&&<div className="demo-pill" style={{marginBottom:'12px',display:'inline-flex',gap:'12px'}}><i/> Optimized {optResult.ordered_stops?.length||0} stops • {optResult.total_distance_km?.toFixed(1)} km • ~{Math.round(optResult.estimated_minutes||0)} mins</div>}<div className="map"><div className="map-grid"/><svg className="routes" viewBox="0 0 900 310" preserveAspectRatio="none" aria-label="Illustrative route lines"><path d="M90 220 Q250 80 400 175 T740 90"/><path d="M120 90 Q260 260 500 150 T820 230"/><path d="M400 175 Q480 260 610 220"/></svg><div className="road r1"/><div className="road r2"/><div className="road r3"/><span className="map-tag t1">NORTH ZONE</span><span className="map-tag t2">CENTRAL</span><span className="map-tag t3">EAST ZONE</span><span className="pin p1">1</span><span className="pin p2">2</span><span className="pin p3">3</span><span className="pin p4">4</span><div className="map-note"><span>●</span> Illustrative demo map <small>Route geometry is simulated</small></div></div></section>
      <section className="panel shipments"><div className="panel-head"><div><h2>Recent shipments</h2><p>Latest activity from your operation</p></div><span className="count-chip">Latest {Math.min(items.length,8)}</span></div>{error&&<div className="alert" role="alert">{error}</div>}<div className="table-wrap"><table><thead><tr><th>TRACKING ID</th><th>ORIGIN → DESTINATION</th><th>STATUS</th><th>WEIGHT</th><th>CREATED</th></tr></thead><tbody>{items.slice(0,8).map(s=><tr key={s.id}><td className="tracking">{s.tracking_code}</td><td>{s.origin?.label||'—'} <span className="muted">→</span> {s.destination?.label||'—'}</td><td><span className={`badge ${s.status}` }><i/>{labels[s.status]||s.status}</span></td><td>{Number(s.weight_kg).toLocaleString()} kg</td><td>{new Date(s.created_at).toLocaleDateString('en-IN',{day:'2-digit',month:'short'})}</td></tr>)}{items.length===0&&!error&&<tr><td colSpan={5} className="empty">{busy?'Loading shipments…':'No shipments yet.'}</td></tr>}</tbody></table></div></section>
      <footer>RouteSphere <span>•</span> Assessment workspace <span>•</span> Mock maps and provider integrations are clearly labeled</footer>
    </section></main>;
}
