import { LeafletMap, TileLayer, Marker, DivIcon, Polyline, Polygon, Circle } from 'leaflet';
import { PLAN } from './plan.js';

/* =====================================================================
   SETTINGS YOU WILL WANT TO EDIT
   ===================================================================== */

// Where the site plan sits on the real map. CAMPUS = the point where the middle of
// the plan lands, METERS_PER_PX = how big the plan is in real life (the plan image is
// 2480 x 3508 px). To line it up with real GPS, stand on two known spots, read their
// lat/lng, and adjust these two values until the plan matches.
const CAMPUS = [14.4549, 120.9295];          // placeholder: St. Peregrine Institute, Bacoor, Cavite
const METERS_PER_PX = 0.05;                  // 0.05 => the site is roughly 103 m x 165 m
const PLAN_CENTER_PX = [1230, 1753];         // middle of the wedge in the plan image

// Show the real street map underneath the plan? (needs a MapTiler key and a good CAMPUS/scale)
const USE_BASE_MAP = false;
const MAP_KEY = 'sBHQ9aFjG4R3z6dxir6w';

// Where routes start when GPS is not available (spot on the yellow path, in plan pixels)
const ENTRANCE_PX = [1660, 3150];
const ENTRANCE_NAME = 'Main Entrance';

// Room names, by block number (blocks are numbered in reading order: top row left to right,
// then down the page). Anything not listed here is called "Room <number>".
const ROOM_NAMES = {
  33: 'Open Stage',            // the half-circle at the bottom
  // 0: "Principal's Office",
  // 1: 'Registrar',
};

// 2nd-floor rooms. Each one sits on top of the block with the same number, and you reach it
// by the stairs at that block's door.  block number -> room name
const UPPER_ROOMS = {
  0: 'Room 201',
  1: 'Room 202',
  2: 'Room 203',
  3: 'Room 204',
  4: 'Room 205',
  5: 'Room 206',
};

/* =====================================================================
   Plan <-> map coordinates
   ===================================================================== */
const M_PER_DEG_LAT = 111320;
const M_PER_DEG_LNG = M_PER_DEG_LAT * Math.cos((CAMPUS[0] * Math.PI) / 180);

const pxToLatLng = ([x, y]) => [
  CAMPUS[0] - ((y - PLAN_CENTER_PX[1]) * METERS_PER_PX) / M_PER_DEG_LAT,
  CAMPUS[1] + ((x - PLAN_CENTER_PX[0]) * METERS_PER_PX) / M_PER_DEG_LNG,
];
const latLngToPx = (lat, lng) => [
  PLAN_CENTER_PX[0] + ((lng - CAMPUS[1]) * M_PER_DEG_LNG) / METERS_PER_PX,
  PLAN_CENTER_PX[1] - ((lat - CAMPUS[0]) * M_PER_DEG_LAT) / METERS_PER_PX,
];
const pxDist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

const planLatLngs = PLAN.outline.map(pxToLatLng);
const lats = planLatLngs.map((p) => p[0]), lngs = planLatLngs.map((p) => p[1]);
const planBounds = [[Math.min(...lats), Math.min(...lngs)], [Math.max(...lats), Math.max(...lngs)]];
const PAD = 0.0006;
const maxBounds = [[planBounds[0][0] - PAD, planBounds[0][1] - PAD], [planBounds[1][0] + PAD, planBounds[1][1] + PAD]];

/* =====================================================================
   Walkable grid: the yellow area is where people can walk
   ===================================================================== */
const G = 8;                 // one grid cell = 8 x 8 plan pixels
const CLEAR = 10;            // keep the path ~10 px (0.5 m) away from walls and edges
const gw = Math.ceil(PLAN.width / G), gh = Math.ceil(PLAN.height / G);
const walk = new Uint8Array(gw * gh);

(function buildWalkMask() {
  const cv = document.createElement('canvas');
  cv.width = gw; cv.height = gh;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, gw, gh);
  ctx.scale(1 / G, 1 / G);
  const trace = (pts) => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
  };
  ctx.lineJoin = 'round';
  ctx.lineWidth = CLEAR * 2;
  ctx.strokeStyle = '#000';
  trace(PLAN.outline);
  ctx.fillStyle = '#fff'; ctx.fill(); ctx.stroke();                     // yellow area, minus a margin at its edge
  PLAN.buildings.forEach((b) => {
    trace(b.points);
    ctx.fillStyle = '#000'; ctx.fill(); ctx.stroke();                   // blocks are solid, with a margin
  });
  const d = ctx.getImageData(0, 0, gw, gh).data;
  for (let i = 0; i < gw * gh; i++) walk[i] = d[i * 4] > 128 ? 1 : 0;
})();

const cellOf = ([x, y]) => [Math.min(gw - 1, Math.max(0, Math.floor(x / G))), Math.min(gh - 1, Math.max(0, Math.floor(y / G)))];
const cellPx = ([cx, cy]) => [(cx + 0.5) * G, (cy + 0.5) * G];
const isWalk = (cx, cy) => cx >= 0 && cy >= 0 && cx < gw && cy < gh && walk[cy * gw + cx] === 1;

// Nearest cell (to a plan point) that satisfies ok(cx, cy), searching outward in rings
function nearestCell(px, ok, maxR) {
  const [sx, sy] = cellOf(px);
  for (let r = 0; r <= maxR; r++) {
    let best = null, bestD = Infinity;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const cx = sx + dx, cy = sy + dy;
        if (!ok(cx, cy)) continue;
        const dd = dx * dx + dy * dy;
        if (dd < bestD) { bestD = dd; best = [cx, cy]; }
      }
    }
    if (best) return best;
  }
  return null;
}

// Everything connected to the entrance is "reachable"; ignore any isolated pockets
const entranceCell = nearestCell(ENTRANCE_PX, isWalk, 80);
const reach = new Uint8Array(gw * gh);
(function floodFromEntrance() {
  if (!entranceCell) return;
  const stack = [entranceCell];
  reach[entranceCell[1] * gw + entranceCell[0]] = 1;
  while (stack.length) {
    const [cx, cy] = stack.pop();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy;
      if (isWalk(nx, ny) && !reach[ny * gw + nx]) { reach[ny * gw + nx] = 1; stack.push([nx, ny]); }
    }
  }
})();
const isReach = (cx, cy) => cx >= 0 && cy >= 0 && cx < gw && cy < gh && reach[cy * gw + cx] === 1;

/* ---------- A* over the grid, then straighten the path ---------- */
function findPath(from, to) {
  const N = gw * gh;
  const gScore = new Float32Array(N).fill(Infinity);
  const prev = new Int32Array(N).fill(-1);
  const done = new Uint8Array(N);
  const heapF = [], heapI = [];
  const push = (f, i) => {
    let k = heapF.length; heapF.push(f); heapI.push(i);
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (heapF[p] <= heapF[k]) break;
      [heapF[p], heapF[k]] = [heapF[k], heapF[p]]; [heapI[p], heapI[k]] = [heapI[k], heapI[p]]; k = p;
    }
  };
  const pop = () => {
    const top = heapI[0], lf = heapF.pop(), li = heapI.pop();
    if (heapF.length) {
      heapF[0] = lf; heapI[0] = li;
      let k = 0;
      for (;;) {
        const l = 2 * k + 1, r = l + 1; let m = k;
        if (l < heapF.length && heapF[l] < heapF[m]) m = l;
        if (r < heapF.length && heapF[r] < heapF[m]) m = r;
        if (m === k) break;
        [heapF[m], heapF[k]] = [heapF[k], heapF[m]]; [heapI[m], heapI[k]] = [heapI[k], heapI[m]]; k = m;
      }
    }
    return top;
  };
  const h = (cx, cy) => {
    const dx = Math.abs(cx - to[0]), dy = Math.abs(cy - to[1]);
    return dx + dy + (Math.SQRT2 - 2) * Math.min(dx, dy);
  };

  const s = from[1] * gw + from[0], t = to[1] * gw + to[0];
  gScore[s] = 0; push(h(from[0], from[1]), s);
  while (heapF.length) {
    const cur = pop();
    if (done[cur]) continue;
    done[cur] = 1;
    if (cur === t) break;
    const cx = cur % gw, cy = (cur / gw) | 0;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = cx + dx, ny = cy + dy;
        if (!isWalk(nx, ny)) continue;
        if (dx && dy && (!isWalk(cx + dx, cy) || !isWalk(cx, cy + dy))) continue;   // no cutting corners
        const ni = ny * gw + nx;
        const ng = gScore[cur] + (dx && dy ? Math.SQRT2 : 1);
        if (ng < gScore[ni]) { gScore[ni] = ng; prev[ni] = cur; push(ng + h(nx, ny), ni); }
      }
    }
  }
  if (!done[t]) return null;
  const cells = [];
  for (let i = t; i !== -1; i = prev[i]) cells.push([i % gw, (i / gw) | 0]);
  return cells.reverse();
}

const lineClear = (a, b) => {
  const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2);
  for (let i = 0; i <= steps; i++) {
    const t = steps ? i / steps : 0;
    if (!isWalk(Math.floor(a[0] + (b[0] - a[0]) * t), Math.floor(a[1] + (b[1] - a[1]) * t))) return false;
  }
  return true;
};
function straighten(cells) {
  const out = [cells[0]];
  let i = 0;
  while (i < cells.length - 1) {
    let j = cells.length - 1;
    while (j > i + 1 && !lineClear(cells[i], cells[j])) j--;
    out.push(cells[j]);
    i = j;
  }
  return out;
}

let lastWalk = { key: '', pts: null };
function walkPath(fromCell, toCell) {
  const key = `${fromCell}|${toCell}`;
  if (lastWalk.key === key) return lastWalk.pts;
  const cells = findPath(fromCell, toCell);
  lastWalk = { key, pts: cells ? straighten(cells).map(cellPx) : null };
  return lastWalk.pts;
}

/* =====================================================================
   Rooms, doors, stairs
   ===================================================================== */
const ROOMS = { 1: [], 2: [] };
const DOORS = [];       // for each block: the spot on the path where you enter it
PLAN.buildings.forEach((b, i) => {
  const cell = nearestCell(b.center, isReach, 250);
  DOORS.push({ cell, px: cell ? cellPx(cell) : b.center });
  ROOMS[1].push({ key: `f1-${i}`, name: ROOM_NAMES[i] || `Room ${i + 1}`, floor: 1, block: i, center: b.center });
  if (UPPER_ROOMS[i]) ROOMS[2].push({ key: `f2-${i}`, name: UPPER_ROOMS[i], floor: 2, block: i, center: b.center });
});

const FLOORS = { 1: { label: '1st Floor' }, 2: { label: '2nd Floor' } };

/* =====================================================================
   State
   ===================================================================== */
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let destination = null;     // a room object
let viewFloor = 0;          // floor currently shown on the map
let me = null;              // live GPS fix: { lat, lng, accuracy }
let gpsError = null;

/* =====================================================================
   Map
   ===================================================================== */
const map = new LeafletMap('map', {
  maxBounds,
  maxBoundsViscosity: 1.0,
  minZoom: 17,
  maxZoom: 22,
  zoomControl: true,
}).fitBounds(planBounds, { padding: [10, 10], maxZoom: 19 });

if (USE_BASE_MAP) {
  new TileLayer(`https://api.maptiler.com/maps/openstreetmap/{z}/{x}/{y}.jpg?key=${MAP_KEY}`, {
    maxNativeZoom: 19,
    maxZoom: 22,
    attribution:
      '<a href="https://www.maptiler.com/copyright/" target="_blank">&copy; MapTiler</a> ' +
      '<a href="https://www.openstreetmap.org/copyright" target="_blank">&copy; OpenStreetMap contributors</a>',
  }).addTo(map);
}

const toggleLayer = (layer, on) => {
  const has = map.hasLayer(layer);
  if (on && !has) layer.addTo(map);
  else if (!on && has) map.removeLayer(layer);
};

const routeLine = new Polyline([], {
  color: '#2e7d32', weight: 5, opacity: 0.95, dashArray: '4 10', lineCap: 'round', interactive: false,
}).addTo(map);
const raiseRoute = () => { if (map.hasLayer(routeLine)) routeLine.bringToFront(); };

// "You are here" (GPS) or the fallback start at the entrance
const meIcon = (text) => new DivIcon({
  className: '',
  html: `<div class="me-dot"></div><span class="room-label me-tag">${esc(text)}</span>`,
  iconSize: [22, 22],
  iconAnchor: [11, 11],
});
const gpsIcon = meIcon('You are here');
const entranceIcon = meIcon(`Start: ${ENTRANCE_NAME}`);
let meIconKind = '';
const meMarker = new Marker(pxToLatLng(ENTRANCE_PX), { title: 'You are here', zIndexOffset: 1000, icon: entranceIcon });
const accuracyCircle = new Circle(CAMPUS, { radius: 0, weight: 1, color: '#2e7d32', fillOpacity: 0.12, interactive: false });

const destMarker = new Marker(CAMPUS, {
  interactive: false,
  zIndexOffset: 900,
  icon: new DivIcon({ className: '', html: '<div class="stop-pin">2</div>', iconSize: [30, 30], iconAnchor: [15, 15] }),
});

/* ---------- The site plan itself, one set of layers per floor ---------- */
const STYLE = {
  1: {
    outline: { color: '#bcb8aa', fillColor: '#ffffe5', weight: 1.5, fillOpacity: 1 },
    block: { color: '#bcb8aa', fillColor: '#d9d0c9', weight: 1.5, fillOpacity: 1 },
    chosen: { color: '#b3321f', fillColor: '#f2b8ad', weight: 2.5, fillOpacity: 1 },
  },
  2: {
    outline: { color: '#9aa8cf', fillColor: '#eaf0fb', weight: 1.5, fillOpacity: 1 },
    block: { color: '#c9c5c0', fillColor: '#e7e4e0', weight: 1, fillOpacity: 0.7 },
    upper: { color: '#4a63b8', fillColor: '#bccaf0', weight: 1.5, fillOpacity: 1 },
    chosen: { color: '#b3321f', fillColor: '#f2b8ad', weight: 2.5, fillOpacity: 1 },
  },
};

const labelMarker = (room) =>
  new Marker(pxToLatLng(room.center), {
    interactive: false,
    icon: new DivIcon({
      className: '',
      html: `<div class="blk"><span class="room-label" data-key="${room.key}">${esc(room.name)}</span></div>`,
      iconSize: [0, 0],
    }),
  });
const stairsMarker = (block) =>
  new Marker(pxToLatLng(DOORS[block].px), {
    title: 'Stairs',
    interactive: false,
    icon: new DivIcon({ className: '', html: '<div class="stairs-pin"></div>', iconSize: [18, 18], iconAnchor: [9, 9] }),
  });

const floorLayers = { 1: [], 2: [] };
const blockPolys = { 1: {}, 2: {} };       // block number -> polygon, so the chosen room can be highlighted

[1, 2].forEach((f) => {
  floorLayers[f].push(new Polygon(planLatLngs, { ...STYLE[f].outline, interactive: false }));

  PLAN.buildings.forEach((b, i) => {
    const room = ROOMS[f].find((r) => r.block === i);
    const style = f === 2 ? (room ? STYLE[2].upper : STYLE[2].block) : STYLE[1].block;
    const poly = new Polygon(b.points.map(pxToLatLng), { ...style, interactive: Boolean(room) });
    if (room) poly.on('click', () => toggleDestination(room));
    blockPolys[f][i] = { poly, base: style };
    floorLayers[f].push(poly);
    if (room) {
      floorLayers[f].push(labelMarker(room));
      if (f === 1 && UPPER_ROOMS[i]) floorLayers[f].push(stairsMarker(i));
      if (f === 2) floorLayers[f].push(stairsMarker(i));
    }
  });
});

/* =====================================================================
   Where the user is (point 1 of every route)
   ===================================================================== */
// Live GPS when the user is on the plan; otherwise the entrance so routes still work.
function getStart() {
  if (me) {
    const raw = latLngToPx(me.lat, me.lng);
    const cell = nearestCell(raw, isReach, 60);          // snap to the nearest walkable spot (within ~24 m)
    if (cell) return { raw, cell, source: 'gps' };
  }
  return { raw: cellPx(entranceCell), cell: entranceCell, source: 'entrance' };
}

function onGeoError(err) {
  gpsError = err.code === 1 ? 'blocked' : 'unavailable';
  render();
}

if ('geolocation' in navigator) {
  navigator.geolocation.watchPosition(
    (pos) => {
      gpsError = null;
      me = { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy };
      render();
    },
    onGeoError,
    { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 }
  );
} else {
  gpsError = 'unsupported';
}

function gpsText() {
  if (gpsError === 'blocked') return `Location is blocked. Allow location access for this site. Routes start at the ${ENTRANCE_NAME}.`;
  if (gpsError === 'unsupported') return `This device does not support GPS. Routes start at the ${ENTRANCE_NAME}.`;
  if (me && getStart().source === 'gps') return `GPS tracking on · accuracy about ${Math.round(me.accuracy)} m`;
  if (me) return `GPS says you are away from the campus, so routes start at the ${ENTRANCE_NAME}.`;
  if (gpsError) return `Could not get your location yet. Routes start at the ${ENTRANCE_NAME} for now.`;
  return `Waiting for GPS… routes start at the ${ENTRANCE_NAME} for now.`;
}

/* =====================================================================
   Navigation: along the yellow path to the room's door, then into the room
   ===================================================================== */
function buildLegs(room) {
  const start = getStart();
  const door = DOORS[room.block];
  if (!start.cell || !door.cell) return null;
  const path = walkPath(start.cell, door.cell);
  if (!path) return null;
  const toDoor = [start.raw, ...path, door.px];

  if (room.floor === 1) {
    return [{ floor: 1, label: `1st Floor: walk to ${room.name}`, points: [...toDoor, room.center] }];
  }
  return [
    { floor: 1, label: '1st Floor: walk to the stairs', points: toDoor },
    { floor: 2, label: `2nd Floor: go up to ${room.name}`, points: [door.px, room.center] },
  ];
}

const legMeters = (pts) => {
  let px = 0;
  for (let i = 1; i < pts.length; i++) px += pxDist(pts[i - 1], pts[i]);
  return px * METERS_PER_PX;
};

function fitLeg(leg) {
  map.fitBounds(leg.points.map(pxToLatLng), { padding: [90, 90], maxZoom: 21 });
}

function setDestination(room) {
  destination = room;
  if (room) {
    const legs = buildLegs(room);
    if (legs) { showFloor(legs[0].floor); fitLeg(legs[0]); return; }
  }
  render();
}

// Tapping the active room again cancels the route
function toggleDestination(room) {
  setDestination(destination?.key === room.key ? null : room);
}

/* =====================================================================
   Floors: switching changes the whole map
   ===================================================================== */
function showFloor(f) {
  if (f !== viewFloor) {
    if (viewFloor) floorLayers[viewFloor].forEach((l) => map.removeLayer(l));
    floorLayers[f].forEach((l) => l.addTo(map));
    viewFloor = f;
    $('map').classList.toggle('floor-1', f === 1);
    $('map').classList.toggle('floor-2', f === 2);
  }
  render();
}

document.querySelectorAll('#floors button').forEach((b) =>
  b.addEventListener('click', () => showFloor(Number(b.dataset.floor))));

const applyZoomClass = () => $('map').classList.toggle('zoom-low', map.getZoom() < 20);
map.on('zoomend', applyZoomClass);
applyZoomClass();

/* =====================================================================
   Render
   ===================================================================== */
function renderChoices() {
  const box = $('room-choices');
  box.innerHTML = '';
  [1, 2].forEach((f) => {
    if (!ROOMS[f].length) return;
    const h = document.createElement('p');
    h.className = 'choice-heading';
    h.textContent = FLOORS[f].label;
    box.appendChild(h);
    ROOMS[f].forEach((r) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = r.name;
      const on = destination?.key === r.key;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
      b.addEventListener('click', () => toggleDestination(r));
      box.appendChild(b);
    });
  });
}

function updateMe(start) {
  const visible = viewFloor === 1;     // GPS puts the user on the ground level, outdoors
  meMarker.setLatLng(pxToLatLng(start.raw));
  if (meIconKind !== start.source) {
    meMarker.setIcon(start.source === 'gps' ? gpsIcon : entranceIcon);
    meIconKind = start.source;
  }
  toggleLayer(meMarker, visible);
  if (start.source === 'gps') accuracyCircle.setLatLng([me.lat, me.lng]).setRadius(me.accuracy);
  toggleLayer(accuracyCircle, visible && start.source === 'gps');
}

function render() {
  const start = getStart();
  const legs = destination ? buildLegs(destination) : null;
  const leg = legs?.find((l) => l.floor === viewFloor);
  routeLine.setLatLngs(leg ? leg.points.map(pxToLatLng) : []);
  raiseRoute();

  // Chosen room: highlight its block, label and pin
  [1, 2].forEach((f) => {
    Object.entries(blockPolys[f]).forEach(([i, { poly, base }]) => {
      poly.setStyle(destination && destination.floor === f && destination.block === Number(i) ? STYLE[f].chosen : base);
    });
  });
  document.querySelectorAll('.room-label[data-key]').forEach((el) =>
    el.classList.toggle('is-dest', el.dataset.key === destination?.key));
  if (destination && destination.floor === viewFloor) {
    destMarker.setLatLng(pxToLatLng(destination.center));
    toggleLayer(destMarker, true);
  } else {
    toggleLayer(destMarker, false);
  }
  updateMe(start);

  document.querySelectorAll('#floors button').forEach((b) => {
    const on = Number(b.dataset.floor) === viewFloor;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', String(on));
  });
  $('gps-status').textContent = gpsText();

  renderChoices();

  const list = $('route-list');
  list.innerHTML = '';
  const first = document.createElement('li');
  first.className = 'is-me';
  first.textContent = start.source === 'gps' ? 'You are here (GPS)' : ENTRANCE_NAME;
  list.appendChild(first);
  (legs || []).forEach((l) => {
    const li = document.createElement('li');
    li.className = 'step';
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'step-btn';
    b.classList.toggle('active', l.floor === viewFloor);
    b.textContent = l.label;
    b.addEventListener('click', () => { showFloor(l.floor); fitLeg(l); });
    li.appendChild(b);
    list.appendChild(li);
  });

  const info = $('next-info');
  if (!destination) {
    info.textContent = 'Pick a room to start navigating.';
  } else if (!legs) {
    info.textContent = `No walkable path to ${destination.name} was found.`;
  } else {
    const m = legs.reduce((sum, l) => sum + legMeters(l.points), 0);
    const mins = Math.max(1, Math.round(m / 1.4 / 60));   // ~1.4 m/s walking speed
    info.textContent = legs.length > 1
      ? `Go to ${destination.name} (2nd Floor) · about ${Math.round(m)} m · take the stairs`
      : `Go to ${destination.name} · about ${Math.round(m)} m · ${mins} min walk`;
  }
}

showFloor(1);
