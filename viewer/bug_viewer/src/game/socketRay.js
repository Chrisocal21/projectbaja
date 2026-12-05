/** A timed installation belongs to the vehicle, item and mount selected on mouse-down. */
export function fitTargetKey(game) {
  if (!game.onFoot || game.paused || game.target !== 'car:fit' || !game.work || game.carPlan?.uid == null) return null;
  return JSON.stringify([game.work.id, game.carPlan.uid, game.fitSocket?.slot.id ?? null]);
}

// Rank compatible sockets in vehicle-local metres. A socket behind the eye
// cannot catch a part, even when its infinite line distance is zero.
export function socketsOnRay(sockets, eye, dir, reach = 5) {
  return sockets.map(socket => {
    const [x,y,z] = socket.center.map((v,i) => v-eye[i]);
    const depth = x*dir[0]+y*dir[1]+z*dir[2];
    return { ...socket, depth, miss: Math.hypot(x-depth*dir[0],y-depth*dir[1],z-depth*dir[2]) };
  }).filter(s => s.depth>0 && s.depth<=reach && s.miss<=0.6)
    .sort((a,b)=>a.miss-b.miss || a.depth-b.depth);
}
