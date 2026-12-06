import React, { useEffect, useRef, useState } from 'react';
import { useProgress } from '@react-three/drei';
import { game } from './store.js';

const TIPS = [
  'Grandpa kept everything. Look under the tarps.',
  'Hold a part near the Bug: green means bolt it on, amber means something has to go first.',
  'Aim at a part with empty hands and press R to take it off.',
  "Dusty at the gas station sells the supplies for odd jobs.",
  'Scrap metal + a welder + a tube bender = shock hoops.',
];

/**
 * Covers the game while the world downloads its models/textures, so you never see it half-built.
 * Stays up until the three.js loaders have been idle for a moment and it's been visible long enough not to flicker.
 */
export default function LoadingScreen() {
  const { active, progress, loaded, total } = useProgress();
  const [show, setShow] = useState(true);
  const st = useRef({ shownAt: performance.now(), lastBusy: performance.now(), active: true });
  st.current.active = active;
  const tip = useRef(TIPS[Math.floor(Math.random() * TIPS.length)]).current;
  useEffect(() => {
    // Downloads finishing isn't "ready": terrain tiles, roads and shaders keep building for a few seconds and cause long frames.
    // Hold the cover until downloads are idle and frames settle. A slow download
    // must not expose an empty canvas just because a wall-clock timeout expired.
    let raf = 0, last = performance.now();
    const frame = t => {
      if (t - last > 90) st.current.lastHitch = t;
      last = t; raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    const id = setInterval(() => {
      const s = st.current, now = performance.now(), busy = s.active;   // real downloads only: fitting a part must never cover the screen
      if (busy) s.lastBusy = now;
      setShow(v => {
        if (!v) return false;   // once the world is up it never comes back: small models streaming in later (a held part, a ghost) just pop in
        const smooth = now - Math.max(s.lastHitch || 0, s.shownAt) > 1500;
        const idle = !busy && now - s.lastBusy > 800 && now - s.shownAt > 1400;
        if (idle && (smooth || now - s.lastBusy > 12000)) return false;
        return v;
      });
    }, 100);
    return () => { clearInterval(id); cancelAnimationFrame(raf); };
  }, []);
  const paddock = game.loadingPlace === 'pg';
  return <div className={`loading baja-loading${paddock ? ' paddock' : ''}${show ? '' : ' done'}`}>
    <div className="baja-screen-art" />
    <div className="baja-screen-shade" />
    <img className="baja-loading-logo" src="/images/project-baja-logo.png" alt="Project: Baja" />
    <div className="baja-load-name">
      <div className="baja-load-kicker">{paddock ? 'DLC 1' : 'Baja County'}</div>
      <h2>{paddock ? 'Proving Grounds' : "Walt's Garage"}</h2>
      {paddock && <p>The paddock</p>}
    </div>
    <div className="baja-load-bar" role="progressbar" aria-label="Loading Baja County" aria-valuenow={progress}>
      <i style={{ width: `${progress}%` }} />
    </div>
    <div className="baja-load-row">
      <span><b>Tip:</b> {tip}</span>
      <span role="status">{active ? `Loading Baja County… ${loaded}/${total}` : 'Setting up the garage…'}</span>
    </div>
  </div>;
}
