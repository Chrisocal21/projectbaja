// The phone opens with P. Real apps: Map, Index, Upgrades, Settings, Fullscreen, Exit.
// Everything else is a grey "coming soon" placeholder until its system exists (see docs/GAMEPLAN.md item 18).
import { tempText } from './units.js';
import { AccountBox } from './CloudBox.jsx';
import AdminApp from './AdminApp.jsx';
import { tempF, feel, skyWord, forecast } from './weatherlogic.js';
import React, { useState } from 'react';
import { game, useGame, save, say, addCash, catalogFor, priceOf, nameOf } from './store.js';
import { cajonCatalog } from './cajonParts.js';
import { cajonProject } from './cajonGift.js';
import { SUPPLY_TABS, suppliesIn } from './garageSupplies.js';
import { placeOrder, ordersOnTheWay, orderName, orderCar, carOnOrder } from './orders.js';
import { VEHICLE_TYPES, FOR_SALE, owned as ownsCar } from './fleet.js';
import { etaText, groupOrders } from './orderlogic.js';
import { effects } from './upgrades.js';
import { LETTER } from './home.js';
import { jobById, jobCheck, SUPPLIES, customerRoom } from './jobs.js';
import { RIDES, rideOf } from './custRides.js';
import { TOOLS, canCarry, giveToPlayer, dropNearPlayer } from './items.js';
import { SaveTools } from './update.jsx';
import ExplorerApp from './ExplorerApp.jsx';
import BrowserApp from './BrowserApp.jsx';
import { takePhoto, updatePhoto, deletePhoto, photos } from './photos.js';
import { coordText, postedFeed } from './photologic.js';
import { compassPoint } from './compass.js';
import { InventoryBody } from './ui.jsx';
import { callTow, towNow } from './tow.js';
import { vehicleReport } from './condition.js';
import { HUD_ICON, worstLevel } from './driveHud.js';
import { FRESH, CORNERS } from '../wear.js';
import { tankOf, startFuel, gaugeWord } from '../rules/fuel.js';

const SOON = { web: 'Browse the internet (parts, cars, news)', bank: 'Money: bills, sales, balance history', texts: 'Messages from suppliers and clients', contacts: 'Who you know in town', jobs: 'Odd jobs and orders', story: 'Story log: letters, photos, notes', camera: 'Take photos for the wall', music: 'Radio and music', weather: 'Weather and time', orders: 'Order parts, watch the delivery on the map', cars: 'Cars for sale' };
const ICONS = {
  map: 'M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14', web: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  bank: 'M12 3v18M16.5 7.5C15.5 6 13.5 5.5 12 5.5c-2 0-3.8 1-3.8 2.8 0 4 8 2 8 6.2 0 1.8-1.8 3-4.2 3-1.8 0-3.6-.7-4.5-2.2',
  settings: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19 12l2-1.5-2-3.5-2.4.8-1.6-1L14.6 4h-4l-.4 2.8-1.6 1L6.2 7 4.2 10.5 6.2 12l-.1 1-2 1.5 2 3.5 2.4-.8 1.6 1 .4 2.8h4l.4-2.8 1.6-1 2.4.8 2-3.5-2-1.5z',
  texts: 'M4 5h16v11H9l-5 4V5z', contacts: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 20c1-4 4-6 8-6s7 2 8 6', jobs: 'M4 8h16v11H4zM9 8V5h6v3', story: 'M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7',
  inv: 'M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2',
  camera: 'M4 8h4l2-3h4l2 3h4v11H4zM12 11a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', music: 'M9 18V6l10-2v12M9 18a3 3 0 1 1-3-3 3 3 0 0 1 3 3zM19 16a3 3 0 1 1-3-3 3 3 0 0 1 3 3z', weather: 'M7 18a4 4 0 0 1 0-8 5 5 0 0 1 9.5-1A4.5 4.5 0 0 1 17 18z',
  orders: 'M3 6h3l2 10h10l2-7H7', tow: 'M2 16V9h9v7M11 12h5l3 3v1M2 16h17M6 19a1.5 1.5 0 1 0 .01 0M15 19a1.5 1.5 0 1 0 .01 0', cars: 'M4 15v-3l2-5h12l2 5v3M4 15h16M7 18v2M17 18v2M7 12h10', vehicle: 'M3 17a9 9 0 1 1 18 0M12 17l4.5-5M3 17h18', explorer: 'M12 21s-6-5.5-6-10a6 6 0 0 1 12 0c0 4.500-6 10-6 10zM12 8.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z', admin: 'M14.7 6.3a4 4 0 0 0-5.4 5.4L4 17l3 3 5.3-5.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.2-.7-.7-2.2z', save: 'M5 4h12l2 2v14H5zM8 4v5h7V4M8 20v-6h8v6', index: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM9 8h6', upgrades: 'M12 20V6M6 12l6-6 6 6', fly: 'M3 13l8-2 4-7 2 1-2 7 6 3v2l-7-1-3 4-2-1 1-5-7 1z', power: 'M12 3v8M6.5 6.5a8 8 0 1 0 11 0', full: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
};
const Ico = ({ d }) => <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;

export function PhonePanel({ start, onResume, onSettings, onWiki, onUpgrades, onMap, onExit, onFly, onTeleport, teleports, fullscreen, onFullscreen, canMap }) {
  useGame();
  const [contactsView, setContactsView] = useState(false), [explorerView, setExplorerView] = useState(false), [soon, setSoon] = useState(null), [saveView, setSaveView] = useState(false), [story, setStory] = useState(null), [jobsView, setJobsView] = useState(false), [bankView, setBankView] = useState(false), [netView, setNetView] = useState(false), [ordersView, setOrdersView] = useState(false), [wxView, setWxView] = useState(false), [carsView, setCarsView] = useState(false), [camView, setCamView] = useState(false), [adminView, setAdminView] = useState(false), [carView, setCarView] = useState(false), [invView, setInvView] = useState(start === 'inv');   // story: null | 'list' | 'letter'
  const real = (key, label, fn, sub) => ({ key, label, fn, sub });
  const apps = [
    ...(game.onFoot ? [real('inv', 'Inventory', () => setInvView(true), 'Tab')] : []),
    ...(canMap ? [real('map', 'Map', onMap, 'M')] : []),
    real('web', 'Internet', () => setNetView(true)), real('bank', `$${game.cash}`, () => setBankView(true)),
    real('save', 'Save', () => setSaveView(true)), real('settings', 'Settings', onSettings), real('admin', 'Admin', () => setAdminView(true), 'test tool'), real('index', 'Index', onWiki, 'I'), real('explorer', 'Explorer', () => setExplorerView(true)),
    ...(game.onFoot ? [real('upgrades', 'Upgrades', onUpgrades, 'U')] : []),
    { key: 'texts', label: 'Texts', soon: true }, real('jobs', 'Jobs', () => setJobsView(true)), real('orders', 'Orders', () => setOrdersView(true)), real('cars', 'Car sales', () => setCarsView(true)), real('vehicle', 'Vehicles', () => setCarView(true), 'condition'),
    real('contacts', 'Contacts', () => setContactsView(true)), real('story', 'Story log', () => setStory('list')), real('camera', 'Camera', () => setCamView(true)), { key: 'music', label: 'Radio', soon: true }, real('weather', 'Weather', () => setWxView(true)),
    real('fly', game.flyMode ? 'Stop flying' : 'Fly', onFly),
    real('full', fullscreen ? 'Exit full' : 'Fullscreen', onFullscreen), real('power', 'Exit', onExit, 'to title'),
  ];
  const SECTIONS = [['Garage', ['vehicle', 'inv', 'orders', 'web', 'jobs', 'cars', 'upgrades']], ['Town', ['map', 'weather', 'bank', 'story', 'camera', 'texts', 'contacts', 'music']], ['Phone', ['index', 'explorer', 'settings', 'save', 'full', 'fly', 'admin', 'power']]];
  const byKey = Object.fromEntries(apps.map(a => [a.key, a])), grouped = SECTIONS.map(([t, ks]) => [t, ks.map(k => byKey[k]).filter(Boolean)]).filter(([, l]) => l.length);
  const appBtn = a => <button key={a.key} className={`ph-app k-${a.key}${a.soon ? ' soon' : ''}`} onClick={() => a.soon ? setSoon(a) : a.fn()}><span className="ph-ico"><Ico d={ICONS[a.key]} /></span><span>{a.label}</span>{a.sub && <small>{a.sub}</small>}</button>;
  return <div className="overlay" onMouseDown={e => { if (e.target === e.currentTarget) onResume(); }}><div className="phone">
    <div className="phone-notch" />
    <div className="phone-top"><span>{clockText(game.clock ?? 9)} <span style={{ opacity: 0.6 }}>▂▄▆</span></span><span>{game.saveLocked ? "● Saving is OFF (see Save)" : game.dev ? "● Test session: not saved" : "● Autosave on"}</span></div>
    {invView ? <div className="phone-soon inv-app"><h3>Inventory</h3><div className="inv-scroll"><InventoryBody /></div><button onClick={() => setInvView(false)}>Back</button></div>
      : contactsView ? <ContactsApp onBack={() => setContactsView(false)} onDone={onResume} onInternet={() => { setContactsView(false); setNetView(true); }} />
      : explorerView ? <ExplorerApp onBack={() => setExplorerView(false)} />
      : adminView ? <AdminApp onBack={() => setAdminView(false)} />
      : carView ? <VehicleApp onBack={() => setCarView(false)} />
      : camView ? <CameraApp onBack={() => setCamView(false)} />
      : carsView ? <CarSalesApp onBack={() => setCarsView(false)} />
      : wxView ? <WeatherApp onBack={() => setWxView(false)} />
      : ordersView ? <OrdersApp onBack={() => setOrdersView(false)} />
      : netView ? <BrowserApp onBack={() => setNetView(false)} parts={<InternetApp embedded />} als={<CarSalesApp embedded />} />
      : bankView ? <MoneyApp onBack={() => setBankView(false)} />
      : jobsView ? <JobsApp onBack={() => setJobsView(false)} />
      : story ? <StoryLog view={story} setView={setStory} />
      : saveView ? <div className="phone-soon"><h3>Save</h3><SaveTools /><AccountBox /><button onClick={() => setSaveView(false)}>Back</button></div>
      : soon ? <div className="phone-soon"><div className="ph-ico"><Ico d={ICONS[soon.key]} /></div><h3>{soon.label}</h3><p>{SOON[soon.key] || 'Coming soon'}</p><small>Placeholder: not built yet</small><button onClick={() => setSoon(null)}>Back</button></div>
      : <div className="phone-grid">{grouped.map(([t, l]) => <React.Fragment key={t}><div className="ph-sec">{t}</div>{l.map(appBtn)}</React.Fragment>)}</div>}
    {teleports?.length > 0 && !soon && !invView && !adminView && !carView && !explorerView && !camView && !wxView && !carsView && !ordersView && !saveView && !story && !jobsView && !bankView && !netView && <details className="phone-tp"><summary>Testing teleport (developer)</summary>{teleports.map(t => <button key={t.key} onClick={() => onTeleport(t.key)}>{t.key} · {t.name}</button>)}</details>}
    <button className="phone-home" onClick={onResume}>Close (P / Tab)</button><div className="phone-pill" />
  </div></div>;
}

/** the Vehicles app (Chris, Nov 29): the phone is the book of every vehicle you own and what is wrong with each; the car you are in has
 *  the same readout on its dash GPS unit (game/Minimap.jsx). Wear and fuel come from the save; heat only for the car you are driving. */
function VehicleApp({ onBack }) {
  const ids = Object.keys(game.fleet || {}).filter(id => VEHICLE_TYPES[id]), [open, setOpen] = useState(game.active);
  const report = id => { const live = id === game.active && !game.onFoot && game.carLive?.id === id, L = live ? game.carLive : {}, fuel = L.fuel ?? game.home?.fuel?.[id] ?? startFuel(id), tank = tankOf(id);
    return vehicleReport({ temp: live ? L.temp : null, damage: L.damage || 0, wear: game.home?.wear?.[id] || FRESH(), psi: game.home?.tirePsi ?? 30, tempUnit: game.settings.tempUnit, fuel, tank, fuelWord: gaugeWord(fuel, tank) }); };
  return <div className="phone-soon veh-app"><h3>Vehicles</h3>
    <div className="veh-list">{ids.map(id => { const rows = report(id), w = worstLevel(rows), here = id === game.active;
      return <div key={id} className={`veh-car ${w}`}>
        <button className="ph-entry veh-head" onClick={() => setOpen(open === id ? null : id)}><b>{VEHICLE_TYPES[id].name}</b>{here && <small>{game.onFoot ? 'last driven' : 'driving'}</small>}
          <span className="veh-dots">{rows.map(r => <svg key={r.key} className={r.level} viewBox="0 0 24 24" aria-label={r.name}><path d={HUD_ICON[r.key]} /></svg>)}</span></button>
        {open === id && rows.map(r => <div key={r.key} className={`veh-row ${r.level}`}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={HUD_ICON[r.key]} /></svg>
          <div className="veh-main"><div className="veh-top"><b>{r.name}</b><span>{r.value}</span></div><i><em style={{ width: `${Math.round(r.frac * 100)}%` }} /></i>
            {r.lines.map((l, k) => <p key={k}>{l}</p>)}
            {r.corners && <div className="veh-corners">{CORNERS.map(c => <span key={c} className={r.corners[c]}>{c}</span>)}</div>}</div></div>)}
      </div>; })}</div>
    <button onClick={onBack}>Back</button></div>;
}

/** the story log (real app, PROPOSAL layout): keepsakes and letters you have found. Walt's letter can be re-read here. */
function StoryLog({ view, setView }) {
  const it = game.items.find(i => i.kind === 'memento' && i.id === 'letter');
  const read = !!game.home?.letter, known = read || (it && it.loc !== 'world');
  const where = !it ? '' : it.loc === 'world' ? (it.wall ? 'hanging on the wall' : 'lying in the garage') : it.loc === 'garage' ? 'on your shelves' : 'with you';
  if (view === 'letter') return <div className="phone-soon"><h3>Walt's letter</h3><div className="card letter" style={{ textAlign: 'left', maxHeight: 280, overflow: 'auto' }}>{LETTER.map((l, i) => <p key={i} className={i === 0 || i === LETTER.length - 1 ? 'sig' : ''}>{l}</p>)}</div><button onClick={() => setView('list')}>Back</button></div>;
  return <div className="phone-soon"><h3>Story log</h3>
    {known ? <button className="ph-entry" onClick={() => { if (!read) { game.home = { ...game.home, letter: true }; save(); } setView('letter'); }}>Walt's letter · {read ? 'read' : 'unread'}{where && <small> · {where}</small>}</button>
      : <p>Nothing yet. Letters and keepsakes you find show up here.</p>}
    <button onClick={() => setView(null)}>Back</button></div>;
}

/** the Jobs app (real, PROPOSAL layout): every customer waiting in the lot, what they need, what it pays, and whether you can do it right now */
function JobsApp({ onBack }) {
  const done = game.home?.jobsDone || 0, room = customerRoom();
  const needName = j => j.need.tool ? TOOLS[j.need.tool]?.name || j.need.tool : j.need.kind === 'supply' ? SUPPLIES[j.need.id]?.name : j.need.kind === 'custWheel' ? 'Their wheel, patched and aired up' : 'A car battery';
  const waiting = game.jobs.map(w => jobById[w.id] && { ...jobById[w.id], ride: RIDES[rideOf(w)].name }).filter(Boolean);
  return <div className="phone-soon"><h3>Jobs</h3>
    {waiting.length ? <div style={{ width: '100%', maxHeight: 300, overflow: 'auto', textAlign: 'left' }}>{waiting.map(j => { const c = jobCheck(j); return <div key={j.id} style={{ padding: '6px 0', borderBottom: '1px solid #ffffff18' }}>
      <p style={{ margin: 0 }}><b>{j.who}</b>: {j.title} <small>· {j.ride}</small></p><p style={{ margin: 0, fontStyle: 'italic', fontSize: 13 }}>"{j.ask}"</p>
      <p style={{ margin: 0, fontSize: 13 }}>Needs: <b>{needName(j)}</b> · Pays <b>${j.pay}</b></p>
      <p style={{ margin: 0, fontSize: 13 }} className={c.ok ? 'ws-good' : 'ws-bad'}>{c.ok ? 'You have it: go to their car in the lot and press E.' : c.why}</p></div>; })}</div>
      : <p>No customer right now. When a car pulls into the lot, the job shows up here.</p>}
    <small>Waiting: {waiting.length} of {room} · Jobs done: {done}</small>
    <button onClick={onBack}>Back</button></div>;
}

const clockText = h => { const m = Math.round((h % 24) * 60), hh = Math.floor(m / 60) % 24, mm = m % 60; return `${hh % 12 || 12}:${String(mm).padStart(2, '0')} ${hh < 12 ? 'AM' : 'PM'}`; };
/** the Money app (real, PROPOSAL layout): balance plus the last 30 changes (game.home.cashLog, written by store.js addCash) */
import { standing, repOf, REGULAR_AT } from './repRules.js';
import { ledgerTotals, orderLine } from './workRules.js';
function MoneyApp({ onBack }) {
  const log = [...(game.home?.cashLog || [])].reverse();
  return <div className="phone-soon"><h3>Money</h3>
    <p style={{ fontSize: 30, fontWeight: 700 }}>${game.cash}</p>
    <p style={{ margin: 0, opacity: 0.8 }}>Standing: {standing(repOf(game.home))} ({repOf(game.home)}) · {Object.values(game.home?.regulars || {}).filter(v => v >= REGULAR_AT).length} regulars</p>
    {(game.home?.workLog || []).length ? <p style={{ margin: 0, opacity: 0.8, fontSize: 12 }}>Work orders: {ledgerTotals(game.home.workLog).jobs} done, ${ledgerTotals(game.home.workLog).pay}{ledgerTotals(game.home.workLog).best ? ` · best customer ${ledgerTotals(game.home.workLog).best}` : ''}</p> : null}
    {(game.home?.workLog || []).slice(-4).reverse().map((o, i) => <p key={i} style={{ margin: 0, fontSize: 12, opacity: 0.7, textAlign: 'left' }}>{orderLine(o)} <small>· {clockText(o.t)}</small></p>)}
    {log.length ? <div style={{ width: '100%', maxHeight: 260, overflow: 'auto', textAlign: 'left' }}>{log.map((e, i) => <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '3px 0', borderBottom: '1px solid #ffffff18' }}>
      <span>{e.why}<small> · {clockText(e.t)}</small></span><b style={{ color: e.d > 0 ? '#7fd88a' : '#e88a80' }}>{e.d > 0 ? '+' : '-'}${Math.abs(e.d)}</b></div>)}</div>
      : <p>No activity yet. Sales, jobs, purchases and bills show up here.</p>}
    <button onClick={onBack}>Back</button></div>;
}

/** the Internet app (real, first slice, PROPOSAL): order parts from an unnamed supplier; the box arrives at the shop pickup area after a few game hours */
function InternetApp({ onBack, embedded }) {
  const [tab, setTab] = useState('part');
  const body = game.build?.body || 'classic', cat = { ...catalogFor(body), stock: cajonCatalog() }, list = cat[tab] || [], waiting = ordersOnTheWay(), hasCajon = !!cajonProject();   // 'stock' = the El Cajon's parts (once Dusty has delivered it)
  const rows = SUPPLY_TABS.some(([k]) => k === tab) ? suppliesIn(tab).map(r => ({ id: r.id, label: r.name, price: r.price, note: r.note, kind: 'garage' })) : list.map(p => ({ id: p.id, label: nameOf(tab, p.id, body), price: priceOf(tab, p.id), kind: tab }));   // supplies and tools are 'garage' orders
  return <div className="phone-soon">{!embedded && <h3>Parts online</h3>}
    <small>Cash ${game.cash} · arrives at the pickup area about {effects().orderHours} game hour{effects().orderHours === 1 ? '' : 's'} after you order</small>
    <div className="phone-tabs">{[['part', 'Parts'], ['wheel', 'Tires'], ['rim', 'Rims'], ...(hasCajon ? [['stock', 'El Cajon']] : []), ...SUPPLY_TABS, ['gear', 'Gear']].map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>
    {tab === 'gear' ? <div style={{ width: '100%', textAlign: 'left' }}>{game.home?.printer ? <p>Photo printer: owned.</p> : <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}><span>Photo printer<small> · ${PRINTER_PRICE} · prints your posted photos</small></span><button disabled={game.dev || game.cash < PRINTER_PRICE} onClick={buyPrinter}>Buy</button></div>}</div> : <div style={{ width: '100%', maxHeight: 230, overflow: 'auto', textAlign: 'left' }}>{rows.map(r => <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '3px 0', borderBottom: '1px solid #ffffff18' }}>
      <span>{r.label}<small> · ${r.price}{r.note ? ` · ${r.note}` : ''}</small></span><button disabled={game.cash < r.price} onClick={() => placeOrder(r.kind, r.id)}>Order</button></div>)}</div>}
    {waiting.length > 0 && <div style={{ width: '100%', textAlign: 'left', maxHeight: 130, overflow: 'auto' }}><small>ON THE WAY</small>{groupOrders(waiting, o => orderName(o, body), etaText).map((g, i) => <div key={i}>{g.name}{g.n > 1 ? ` ×${g.n}` : ''}<small> · {etaText(g.left)}</small></div>)}</div>}
    {!embedded && <button onClick={onBack}>Back</button>}</div>;
}

/** Contacts: the people and places you can call. Dusty's store and the off-road shop take orders (the same as the Internet app); the tow truck brings you home (game/tow.js). */
const CONTACTS = [
  { id: 'dusty', name: "Dusty's store", sub: 'groceries, tools, plug kits, spray paint' },
  { id: 'offroad', name: 'Off-road parts', sub: 'order parts and wheels' },
  { id: 'tow', name: 'Tow truck', sub: "a ride back to Walt's garage, anywhere" },
];
function ContactsApp({ onBack, onDone, onInternet }) {
  const [open, setOpen] = useState(null);
  if (open === 'tow') return <TowApp onBack={() => setOpen(null)} onDone={onDone} />;
  return <div className="phone-soon"><h3>Contacts</h3>
    <div style={{ width: '100%', textAlign: 'left' }}>{CONTACTS.map(c => <div key={c.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '8px 0', borderBottom: '1px solid #ffffff18' }}>
      <span><b>{c.name}</b><br /><small>{c.sub}</small></span>
      <button onClick={() => (c.id === 'tow' ? setOpen('tow') : onInternet())}>Call</button></div>)}</div>
    <button onClick={onBack}>Back</button></div>;
}

/** Tow truck: a ride back to Walt's garage from anywhere on the map (game/tow.js). */
function TowApp({ onBack, onDone }) {
  useGame();
  const q = towNow();
  return <div className="phone-soon"><h3>Tow truck</h3>
    {q.near ? <p>You're already at the garage.</p> : <><p>A truck takes you and your vehicle back to Walt's garage.</p>
      <p><b>${q.fee}</b> · about {q.hours} {q.hours === 1 ? 'hour' : 'hours'} · {q.km.toFixed(1)} km out</p>
      {q.charge < q.fee && <small>You're short: the driver takes what you have.</small>}
      <button onClick={() => { callTow(); onDone(); }}>Call a tow</button></>}
    <button onClick={onBack}>Back</button></div>;
}

function OrdersApp({ onBack }) {
  const body = game.build?.body || 'classic', waiting = ordersOnTheWay();
  return <div className="phone-soon"><h3>Orders</h3>
    {waiting.length ? <div style={{ width: '100%', textAlign: 'left' }}><small>ON THE WAY (arrives at the shop pickup area; see the Map)</small>{groupOrders(waiting, o => orderName(o, body), etaText).map((g, i) => <div key={i} style={{ padding: '3px 0', borderBottom: '1px solid #ffffff18' }}>{g.name}{g.n > 1 ? ` ×${g.n}` : ''}<small> · {etaText(g.left)}</small></div>)}</div>
      : <p>Nothing on the way. Order parts in Internet.</p>}
    <button onClick={onBack}>Back</button></div>;
}

/** Camera + Feed (PROPOSAL, first slice): take a photo of the view, add a caption, post it. Every photo remembers where it was taken (place + coordinates + facing). */
function CameraApp({ onBack }) {
  const [tab, setTab] = useState('feed'), [draft, setDraft] = useState(() => photos().find(p => !p.posted) || null), [busy, setBusy] = useState(false), [cap, setCap] = useState('');
  const feed = postedFeed(photos());
  const snap = () => { setBusy(true); takePhoto(p => { setBusy(false); if (p) { setDraft(p); setCap(''); setTab('new'); } }); };
  const where = p => `${p.where} · ${coordText(p.x, p.z)} · facing ${compassPoint(p.bearing)}`;
  return <div className="phone-soon"><h3>Camera</h3>
    <div style={{ display: 'flex', gap: 6 }}><button className={tab === 'new' ? 'on' : ''} onClick={() => setTab('new')}>Photo</button><button className={tab === 'feed' ? 'on' : ''} onClick={() => setTab('feed')}>Feed ({feed.length})</button></div>
    {tab === 'new' && (draft
      ? <div style={{ width: '100%', textAlign: 'left' }}><img src={draft.img} alt="" style={{ width: '100%', borderRadius: 6 }} /><small>{where(draft)}</small>
        <input value={cap} onChange={e => setCap(e.target.value)} placeholder="Add a caption" maxLength={120} style={{ width: '100%', boxSizing: 'border-box', margin: '6px 0' }} />
        <div style={{ display: 'flex', gap: 6 }}><button onClick={() => { updatePhoto(draft.id, { caption: cap.trim(), posted: true }); setDraft(null); setTab('feed'); }}>Post</button><button onClick={() => { deletePhoto(draft.id); setDraft(null); }}>Delete</button></div></div>
      : <div><p>Takes a photo of whatever is on screen right now and remembers where you were.</p><button disabled={busy} onClick={snap}>{busy ? '...' : 'Take photo'}</button></div>)}
    {tab === 'feed' && <div style={{ width: '100%', maxHeight: 330, overflow: 'auto', textAlign: 'left' }}>
      {feed.length ? feed.map(p => <div key={p.id} style={{ padding: '6px 0', borderBottom: '1px solid #ffffff18' }}><img src={p.img} alt="" style={{ width: '100%', borderRadius: 6 }} />
        {p.caption && <div>{p.caption}</div>}<small>{where(p)} · {clockLabel(p.clock)}</small>
        <div style={{ display: 'flex', gap: 6, marginTop: 4 }}><button onClick={() => { if (game.items.some(i => i.kind === 'memento' && i.id === 'photo' && i.pid === p.id)) return say('You already printed that one.'); !game.home?.printer ? say('You need a photo printer first (Internet, Gear).') : canCarry('memento', 'photo') ? giveToPlayer('memento', 'photo', { pid: p.id }) : dropNearPlayer('memento', 'photo'); game.home?.printer && say('Printed. Hang it on a garage wall with G.'); }}>Print</button><button onClick={() => deletePhoto(p.id)}>Delete</button></div></div>)
        : <p>No posts yet. Take a photo and post it.</p>}
</div>}
    <button onClick={onBack}>Back</button></div>;
}
const clockLabel = h => clockText(h);


const PRINTER_PRICE = 120;   // PROPOSAL
function buyPrinter() { if (game.dev) return say('Buying is off in test sessions.'); if (game.cash < PRINTER_PRICE) return say(`Not enough cash ($${PRINTER_PRICE}).`); addCash(-PRINTER_PRICE, 'Bought: photo printer'); game.home = { ...game.home, printer: true }; save(); say('Bought a photo printer. You can print photos from the Camera feed.'); }

/** the Weather app (real, PROPOSAL layout): the game has no weather system yet, so Road and Wind are honest 'quiet' rows until it does (see weatherlogic.js) */
function WeatherApp({ onBack }) {
  useGame();
  const h = game.clock ?? 9, t = tempF(h), hr = x => clockText(x).replace(':00 AM', 'a').replace(':00 PM', 'p');
  return <div className="phone-soon"><h3>Weather</h3>
    <p style={{ fontSize: 44, fontWeight: 700, margin: 0 }}>{tempText(t, 'F', game.settings.tempUnit)}</p>
    <p style={{ margin: '0 0 6px' }}>{skyWord(h)} · {feel(t)} · {clockText(h)}</p>
    <div style={{ display: 'flex', gap: 6, justifyContent: 'center', margin: '6px 0' }}>{forecast(h, 6).map(f => <div key={f.hour} style={{ flex: 1, background: '#ffffff12', borderRadius: 10, padding: '6px 2px', textAlign: 'center' }}><small>{hr(f.hour)}</small><div style={{ fontWeight: 600 }}>{tempText(f.temp, 'F', game.settings.tempUnit, true)}</div></div>)}</div>
    <div style={{ textAlign: 'left', width: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0', borderBottom: '1px solid #ffffff18' }}><span>Roads</span><span>Dry</span></div>
      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0', borderBottom: '1px solid #ffffff18' }}><span>Wind and dust</span><span>No warnings</span></div></div>
    <button onClick={onBack}>Back</button></div>;
}

/** the Car sales app (real, PROPOSAL): the cars on Al's lot with the same prices as the dealer; buying orders one, which is left at Al's lot a few hours later */
function CarSalesApp({ onBack, embedded }) {
  useGame();
  return <div className="phone-soon">{!embedded && <><h3>Car sales</h3><small>Honest Al's Used Cars</small></>}
    <div style={{ width: '100%', maxHeight: 300, overflow: 'auto', textAlign: 'left' }}>{FOR_SALE.map(({ id }) => { const t = VEHICLE_TYPES[id], mine = ownsCar(id), onWay = carOnOrder(id), sellable = !!t.dims;
      return <div key={id} style={{ padding: '8px 0', borderBottom: '1px solid #ffffff18' }}>
        <b>{t.name}</b><div><small>"{t.pitch}"</small></div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 4 }}><span>${t.price.toLocaleString()}</span>
          <button disabled={mine || onWay || !sellable || game.dev || game.cash < t.price} onClick={() => orderCar(id)}>{mine ? 'Yours' : onWay ? 'On the way' : !sellable ? 'Not yet' : game.cash < t.price ? 'Need more cash' : 'Buy'}</button></div></div>; })}</div>
    {!embedded && <button onClick={onBack}>Back</button>}</div>;
}
