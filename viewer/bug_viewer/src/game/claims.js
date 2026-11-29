// The claims you stake while flying (the pure rules are worlds/landClaims.js). They are kept in this browser, apart from game saves,
// so starting a new game does not wipe your planning.
import { cleanClaims, SAVED_CLAIMS } from '../worlds/landClaims.js';

const KEY = 'projectbaja.landClaims';
const load = () => { try { return cleanClaims(JSON.parse(window.localStorage.getItem(KEY) || '[]')); } catch { return []; } };
let mine = typeof window === 'undefined' ? [] : load();
let version = 0;

export const stakedClaims = () => mine;
/** every claim made on purpose: the ones in the repo and the ones in this browser */
export const savedClaims = () => [...SAVED_CLAIMS.map(c => ({ group: 'saved', ...c })), ...mine];
export const claimsVersion = () => version;
export function setStaked(list) {
  mine = cleanClaims(list); version++;
  try { window.localStorage.setItem(KEY, JSON.stringify(mine)); } catch { /* private window: the claims last until the page closes */ }
}
