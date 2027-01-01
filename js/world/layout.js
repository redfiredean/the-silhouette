// The floor plan. Distances are in metres. x = west to east, z = north to south.
export const ROOMS = {
  foyer: { x0: -7, x1: 7, z0: -2, z1: 10, h: 7.4, wall: 'wallFoyer', floor: 'floorFoyer', ceil: 'ceilingFoyer', wains: 1.15, big: true, floorColor: 0x5c5650, wallColor: 0x6a3a34, step: 'stone', echo: 1 },
  parlor: { x0: -17, x1: -7, z0: 0, z1: 10, h: 4, wall: 'wallParlor', floor: 'floorParlor', ceil: 'ceiling', wains: 1, floorColor: 0x5a4030, wallColor: 0x46604e, step: 'wood', echo: .5 },
  dining: { x0: 7, x1: 17, z0: 0, z1: 10, h: 4, wall: 'wallDining', floor: 'floorDining', ceil: 'ceiling', wains: 1, floorColor: 0x5a3826, wallColor: 0x7a6240, step: 'wood', echo: .55 },
  library: { x0: -17, x1: -7, z0: -12, z1: 0, h: 4.6, wall: 'wallLibrary', floor: 'floorLibrary', ceil: 'ceiling', wains: 0, floorColor: 0x54402f, wallColor: 0x4e3328, step: 'wood', echo: .4 },
  kitchen: { x0: 7, x1: 17, z0: -12, z1: 0, h: 3.6, wall: 'wallKitchen', floor: 'floorKitchen', ceil: 'ceiling', wains: 1.45, wainsMat: 'tileKitchen', trim: 'trimPaint', floorColor: 0x5e6660, wallColor: 0x8c9484, step: 'stone', echo: .75 },
  hall: { x0: -7, x1: 7, z0: -5, z1: -2, h: 3.4, wall: 'wallHall', floor: 'floorHall', ceil: 'ceiling', wains: 1, floorColor: 0x6a5240, wallColor: 0x6e4640, step: 'wood', echo: .5 },
  nursery: { x0: -7, x1: 0, z0: -12, z1: -5, h: 3.6, wall: 'wallNursery', floor: 'floorNursery', ceil: 'ceiling', wains: .9, wainsMat: 'wainNursery', trim: 'trimPaint', floorColor: 0x6e5a42, wallColor: 0x6a8a98, step: 'wood', echo: .45 },
  servant: { x0: 0, x1: 7, z0: -12, z1: -5, h: 3.2, wall: 'wallServant', floor: 'floorServant', ceil: 'ceiling', wains: 0, floorColor: 0x605a50, wallColor: 0x726a5c, step: 'stone', echo: .6 },
  basement: { x0: 2.2, x1: 4.8, z0: -19, z1: -12, h: 3, wall: 'wallBasement', floorColor: 0x504840, wallColor: 0x4e3c34, step: 'stone', echo: .9 },
};
// what you can see from where (so the computer skips drawing rooms you can't)
export const SEES = { foyer: ['parlor', 'dining', 'hall', 'outside'], parlor: ['foyer', 'library'], dining: ['foyer', 'kitchen'], library: ['parlor', 'hall'], kitchen: ['dining', 'hall'], hall: ['foyer', 'library', 'kitchen', 'nursery', 'servant'], nursery: ['hall'], servant: ['hall', 'basement'], basement: ['servant'], outside: ['foyer'] };
const D = (at, w = 1.3, h = 2.6, o = {}) => ({ a: at - w / 2, b: at + w / 2, y0: 0, y1: h, ...o }), W = (at, w = 1.5, y0 = .75, y1 = 3.1, o = {}) => ({ a: at - w / 2, b: at + w / 2, y0, y1, win: true, ...o });
// walls: axis 'x' = runs east-west at z=at. n = room on the smaller side, p = room on the bigger side
export const WALLS = [
  { ax: 'x', at: 10, from: -17, to: -7, n: 'parlor', p: null, op: [W(-14.2), W(-10.2)] }, { ax: 'x', at: 10, from: -7, to: 7, n: 'foyer', p: null, op: [D(0, 2.06, 2.96, { front: true, arch: true }), W(-4.4, 1.6, .8, 4.6), W(4.4, 1.6, .8, 4.6)] }, { ax: 'x', at: 10, from: 7, to: 17, n: 'dining', p: null, op: [W(10.2), W(14.2)] },
  { ax: 'x', at: 0, from: -17, to: -7, n: 'library', p: 'parlor', op: [D(-12, 1.3, 2.6, { door: 'libS' })] }, { ax: 'x', at: 0, from: 7, to: 17, n: 'kitchen', p: 'dining', op: [D(12, 1.3, 2.6, { door: 'kitS' })] },
  { ax: 'x', at: -2, from: -7, to: 7, n: 'hall', p: 'foyer', op: [D(-5, 1.7, 2.75), D(5, 1.7, 2.75)] },
  { ax: 'x', at: -5, from: -7, to: 0, n: 'nursery', p: 'hall', op: [D(-3.5, 1.2, 2.5, { door: 'nurs' })] }, { ax: 'x', at: -5, from: 0, to: 7, n: 'servant', p: 'hall', op: [D(3.5, 1.4, 2.6)] },
  { ax: 'x', at: -12, from: -17, to: -7, n: null, p: 'library', op: [W(-12, 1.6, 1.1, 3.6)] }, { ax: 'x', at: -12, from: -7, to: 0, n: null, p: 'nursery', op: [W(-2, 1.3, 1.1, 2.7)] }, { ax: 'x', at: -12, from: 0, to: 7, n: 'basement', p: 'servant', op: [D(3.5, 1.14, 2.3, { door: 'base' })] }, { ax: 'x', at: -12, from: 7, to: 17, n: null, p: 'kitchen', op: [W(12, 1.8, 1.35, 2.8)] },
  { ax: 'z', at: -17, from: -12, to: 0, n: null, p: 'library', op: [] }, { ax: 'z', at: -17, from: 0, to: 10, n: null, p: 'parlor', op: [W(2.0), W(8.4)] }, { ax: 'z', at: 17, from: -12, to: 0, n: 'kitchen', p: null, op: [W(-3.2, 1.4, 1.35, 2.8)] }, { ax: 'z', at: 17, from: 0, to: 10, n: 'dining', p: null, op: [W(2.4), W(7.6)] },
  { ax: 'z', at: -7, from: -12, to: -5, n: 'library', p: 'nursery', op: [] }, { ax: 'z', at: -7, from: -5, to: -2, n: 'library', p: 'hall', op: [D(-3.5, 1.2, 2.5, { door: 'libE' })] }, { ax: 'z', at: -7, from: -2, to: 0, n: 'library', p: 'foyer', op: [] }, { ax: 'z', at: -7, from: 0, to: 10, n: 'parlor', p: 'foyer', op: [D(6, 1.4, 2.7, { door: 'parl' })] },
  { ax: 'z', at: 7, from: -12, to: -5, n: 'servant', p: 'kitchen', op: [] }, { ax: 'z', at: 7, from: -5, to: -2, n: 'hall', p: 'kitchen', op: [D(-3.5, 1.2, 2.5, { door: 'kitW' })] }, { ax: 'z', at: 7, from: -2, to: 0, n: 'foyer', p: 'kitchen', op: [] }, { ax: 'z', at: 7, from: 0, to: 10, n: 'foyer', p: 'dining', op: [D(6, 1.4, 2.7, { door: 'dini' })] },
  { ax: 'z', at: 0, from: -12, to: -5, n: 'nursery', p: 'servant', op: [] },
];
export const T = .26, GAL = 3.6, STAIR = { x: 1.65, z0: .2, z1: 5.0, n: 20 };
// The top floor, for chapter two. It is kept 60 metres east of the house, on the same level, so the two never get in each other's way
export const ROOMS2 = {
  gallery: { x0: 61, x1: 79, z0: -1.5, z1: 1.5, h: 3.3, wall: 'wallGallery', floor: 'floorHall', ceil: 'ceiling', wains: 1, floorColor: 0x5a4636, wallColor: 0x5a4458, step: 'wood', echo: .7 },
  play: { x0: 61, x1: 69, z0: -9.5, z1: -1.5, h: 3.6, wall: 'wallPlay', floor: 'floorNursery', ceil: 'ceiling', wains: .9, wainsMat: 'wainPlay', trim: 'trimPaint', floorColor: 0x6e5a42, wallColor: 0x8a7a4a, step: 'wood', echo: .5 },
  shop: { x0: 69, x1: 79, z0: -9.5, z1: -1.5, h: 3.6, wall: 'wallShop', floor: 'floorLibrary', ceil: 'ceiling', wains: 0, floorColor: 0x54402f, wallColor: 0x6c665a, step: 'wood', echo: .6 },
  study: { x0: 61, x1: 69, z0: 1.5, z1: 9.5, h: 3.6, wall: 'wallStudy', floor: 'floorDining', ceil: 'ceiling', wains: 0, floorColor: 0x5a3826, wallColor: 0x3e4a42, step: 'wood', echo: .45 },
  bed: { x0: 69, x1: 79, z0: 1.5, z1: 9.5, h: 3.6, wall: 'wallBed', floor: 'floorParlor', ceil: 'ceiling', wains: 1, floorColor: 0x5a4030, wallColor: 0x4a5470, step: 'wood', echo: .4 },
  lobby: { x0: 79, x1: 86.5, z0: -3, z1: 3, h: 3.8, wall: 'wallLobby', floor: 'floorServant', ceil: 'ceiling', wains: 0, floorColor: 0x605a50, wallColor: 0x5a4c44, step: 'stone', echo: .9 },
  // the north hall and the south hall, either side of the lift, and the five rooms off them
  north: { x0: 79, x1: 82, z0: -22, z1: -3, h: 3.3, wall: 'wallGallery', floor: 'floorHall', ceil: 'ceiling', wains: 1, floorColor: 0x5a4636, wallColor: 0x5a4458, step: 'wood', echo: .8 },
  south: { x0: 79, x1: 82, z0: 3, z1: 22, h: 3.3, wall: 'wallGallery', floor: 'floorHall', ceil: 'ceiling', wains: 1, floorColor: 0x5a4636, wallColor: 0x5a4458, step: 'wood', echo: .8 },
  sheets: { x0: 82, x1: 91, z0: -12, z1: -3, h: 3.6, wall: 'wallShop', floor: 'floorLibrary', ceil: 'ceiling', wains: 0, floorColor: 0x54402f, wallColor: 0x6c665a, step: 'wood', echo: .6 },
  ward: { x0: 82, x1: 93, z0: -22, z1: -12, h: 3.6, wall: 'wallKitchen', floor: 'floorKitchen', ceil: 'ceiling', wains: 1.45, wainsMat: 'tileKitchen', trim: 'trimPaint', floorColor: 0x5e6660, wallColor: 0x8c9484, step: 'stone', echo: .9 },
  bath: { x0: 72, x1: 79, z0: -20, z1: -13, h: 3.4, wall: 'wallKitchen', floor: 'floorKitchen', ceil: 'ceiling', wains: 1.45, wainsMat: 'tileKitchen', trim: 'trimPaint', floorColor: 0x5e6660, wallColor: 0x8c9484, step: 'stone', echo: 1 },
  feast: { x0: 82, x1: 93, z0: 3, z1: 13, h: 3.9, wall: 'wallDining', floor: 'floorDining', ceil: 'ceiling', wains: 1, floorColor: 0x5a3826, wallColor: 0x7a6240, step: 'wood', echo: .55 },
  coats: { x0: 69, x1: 79, z0: 12, z1: 21, h: 3.4, wall: 'wallStudy', floor: 'floorParlor', ceil: 'ceiling', wains: 0, floorColor: 0x5a4030, wallColor: 0x3e4a42, step: 'carpet', echo: .1 },
};
Object.assign(SEES, { gallery: ['play', 'shop', 'study', 'bed', 'lobby'], play: ['gallery'], shop: ['gallery'], study: ['gallery'], bed: ['gallery'], lobby: ['gallery', 'north', 'south'], north: ['lobby', 'sheets', 'ward', 'bath'], south: ['lobby', 'feast', 'coats'], sheets: ['north'], ward: ['north'], bath: ['north'], feast: ['south'], coats: ['south'] });
// Under everything: where the lift lands
export const ROOMS3 = { tunnel: { x0: 58, x1: 82, z0: 47, z1: 53, h: 3.2, wall: 'stone', floor: 'mud', ceil: 'stone', wains: 0, floorColor: 0x3a332a, wallColor: 0x4a4640, step: 'wet', echo: 1 },
  // chapter three: the dark way at the fork, where the paths meet, and the waiting room
  dark: { x0: 57, x1: 86, z0: 22, z1: 47, h: 2.4, wall: 'stone', floor: 'mud', ceil: 'stone', wains: 0, floorColor: 0x3a332a, wallColor: 0x4a4640, step: 'wet', echo: 1 },
  cross: { x0: 48, x1: 61, z0: 47.5, z1: 57.5, h: 3.9, wall: 'stone', floor: 'mud', ceil: 'stone', wains: 0, floorColor: 0x3a332a, wallColor: 0x4a4640, step: 'stone', echo: 1 },
  wait: { x0: 61, x1: 75, z0: 54, z1: 63, h: 3.6, wall: 'stone', floor: 'mud', ceil: 'stone', wains: 0, floorColor: 0x3a332a, wallColor: 0x4a4640, step: 'stone', echo: .9 },
  // where it sleeps, the baths, the photographs, and everything behind the iron door
  nest: { x0: 48, x1: 57, z0: 32, z1: 47.5, h: 3, wall: 'stone', floor: 'mud', ceil: 'stone', wains: 0, floorColor: 0x3a332a, wallColor: 0x4a4640, step: 'wet', echo: .5 },
  pools: { x0: 30, x1: 48, z0: 38, z1: 51, h: 3.8, wall: 'tileKitchen', floor: 'floorKitchen', ceil: 'ceiling', wains: 0, floorColor: 0x5e6660, wallColor: 0x8c9484, step: 'wet', echo: 1 },
  prints: { x0: 36, x1: 48, z0: 54, z1: 66, h: 3, wall: 'wallShop', floor: 'floorServant', ceil: 'ceiling', wains: 0, floorColor: 0x3a2a22, wallColor: 0x5a4a40, step: 'stone', echo: .3 },
  down: { x0: 24, x1: 48, z0: 51, z1: 70, h: 2.4, wall: 'stone', floor: 'mud', ceil: 'stone', wains: 0, floorColor: 0x3a332a, wallColor: 0x4a4640, step: 'wet', echo: 1 },
  low: { x0: 21.6, x1: 48, z0: 70, z1: 86.8, h: 1.2, wall: 'vent', floor: 'vent', ceil: 'vent', wains: 0, floorColor: 0x4a4c4a, wallColor: 0x565a58, step: 'vent', echo: .9 },
  sump: { x0: 48, x1: 74, z0: 68, z1: 90, h: 6, wall: 'brick', floor: 'cobble', ceil: 'brick', wains: 0, floorColor: 0x34342f, wallColor: 0x4a4038, step: 'wet', echo: 1 },
  after: { x0: 74, x1: 99, z0: 38.5, z1: 90, h: 2.4, wall: 'stone', floor: 'mud', ceil: 'stone', wains: 0, floorColor: 0x3a332a, wallColor: 0x4a4640, step: 'wet', echo: 1 },
  shaft: { x0: 89, x1: 94, z0: 29.4, z1: 38.5, h: 24, wall: 'brick', floor: 'metal', ceil: 'brick', wains: 0, floorColor: 0x3a332a, wallColor: 0x4a4038, step: 'wood', echo: 1 } };
Object.assign(SEES, { tunnel: ['cross', 'dark'], dark: ['tunnel'], cross: ['tunnel', 'wait', 'nest'], wait: ['cross'], nest: ['cross'], pools: ['cross'], prints: ['cross'], down: ['cross', 'low'], low: ['down', 'sump'], sump: ['low', 'after'], after: ['sump', 'shaft'], shaft: ['after'] });
export const WALLS2 = [
  { ax: 'x', at: -1.5, from: 61, to: 69, n: 'play', p: 'gallery', op: [D(65.5, 1.15, 2.4)] }, { ax: 'x', at: -1.5, from: 69, to: 79, n: 'shop', p: 'gallery', op: [D(76, 1.15, 2.4)] },
  { ax: 'x', at: 1.5, from: 61, to: 69, n: 'gallery', p: 'study', op: [D(64.2, 1.15, 2.4)] }, { ax: 'x', at: 1.5, from: 69, to: 79, n: 'gallery', p: 'bed', op: [D(73.6, 1.15, 2.4)] },
  { ax: 'x', at: -9.5, from: 61, to: 69, n: null, p: 'play', op: [] }, { ax: 'x', at: -9.5, from: 69, to: 79, n: null, p: 'shop', op: [] }, { ax: 'x', at: 9.5, from: 61, to: 69, n: 'study', p: null, op: [] }, { ax: 'x', at: 9.5, from: 69, to: 79, n: 'bed', p: null, op: [] },
  { ax: 'z', at: 61, from: -9.5, to: -1.5, n: null, p: 'play', op: [] }, { ax: 'z', at: 61, from: -1.5, to: 1.5, n: null, p: 'gallery', op: [] }, { ax: 'z', at: 61, from: 1.5, to: 9.5, n: null, p: 'study', op: [] },
  { ax: 'z', at: 69, from: -9.5, to: -1.5, n: 'play', p: 'shop', op: [] }, { ax: 'z', at: 69, from: 1.5, to: 9.5, n: 'study', p: 'bed', op: [] },
  { ax: 'z', at: 79, from: -9.5, to: -3, n: 'shop', p: 'north', op: [] }, { ax: 'z', at: 79, from: -3, to: -1.5, n: 'shop', p: 'lobby', op: [] }, { ax: 'z', at: 79, from: -1.5, to: 1.5, n: 'gallery', p: 'lobby', op: [D(0, 1.7, 2.7)] }, { ax: 'z', at: 79, from: 1.5, to: 3, n: 'bed', p: 'lobby', op: [] }, { ax: 'z', at: 79, from: 3, to: 9.5, n: 'bed', p: 'south', op: [] },
  { ax: 'x', at: -3, from: 79, to: 82, n: 'north', p: 'lobby', op: [D(80.75, 1.5, 2.6)] }, { ax: 'x', at: -3, from: 82, to: 86.5, n: 'sheets', p: 'lobby', op: [] }, { ax: 'x', at: 3, from: 79, to: 82, n: 'lobby', p: 'south', op: [D(80.75, 1.5, 2.6)] }, { ax: 'x', at: 3, from: 82, to: 86.5, n: 'lobby', p: 'feast', op: [] }, { ax: 'z', at: 86.5, from: -3, to: 3, n: 'lobby', p: null, op: [] },
  // north side
  { ax: 'x', at: -3, from: 86.5, to: 91, n: 'sheets', p: null, op: [] }, { ax: 'z', at: 91, from: -12, to: -3, n: 'sheets', p: null, op: [] }, { ax: 'x', at: -12, from: 82, to: 91, n: 'ward', p: 'sheets', op: [] }, { ax: 'x', at: -12, from: 91, to: 93, n: 'ward', p: null, op: [] }, { ax: 'z', at: 93, from: -22, to: -12, n: 'ward', p: null, op: [] }, { ax: 'x', at: -22, from: 82, to: 93, n: null, p: 'ward', op: [] },
  { ax: 'z', at: 82, from: -12, to: -3, n: 'north', p: 'sheets', op: [D(-7.5, 1.15, 2.4)] }, { ax: 'z', at: 82, from: -22, to: -12, n: 'north', p: 'ward', op: [D(-17, 1.15, 2.4)] }, { ax: 'x', at: -22, from: 79, to: 82, n: null, p: 'north', op: [] },
  { ax: 'z', at: 79, from: -13, to: -9.5, n: null, p: 'north', op: [] }, { ax: 'z', at: 79, from: -20, to: -13, n: 'bath', p: 'north', op: [D(-14.6, 1.15, 2.4)] }, { ax: 'z', at: 79, from: -22, to: -20, n: null, p: 'north', op: [] }, { ax: 'x', at: -20, from: 72, to: 79, n: null, p: 'bath', op: [] }, { ax: 'x', at: -13, from: 72, to: 79, n: 'bath', p: null, op: [] }, { ax: 'z', at: 72, from: -20, to: -13, n: null, p: 'bath', op: [] },
  // south side
  { ax: 'x', at: 3, from: 86.5, to: 93, n: null, p: 'feast', op: [] }, { ax: 'z', at: 93, from: 3, to: 13, n: 'feast', p: null, op: [] }, { ax: 'x', at: 13, from: 82, to: 93, n: 'feast', p: null, op: [] }, { ax: 'z', at: 82, from: 3, to: 13, n: 'south', p: 'feast', op: [D(5.4, 1.15, 2.4)] }, { ax: 'z', at: 82, from: 13, to: 22, n: 'south', p: null, op: [] }, { ax: 'x', at: 22, from: 79, to: 82, n: 'south', p: null, op: [] },
  { ax: 'z', at: 79, from: 9.5, to: 12, n: null, p: 'south', op: [] }, { ax: 'z', at: 79, from: 12, to: 21, n: 'coats', p: 'south', op: [D(15, 1.15, 2.4)] }, { ax: 'z', at: 79, from: 21, to: 22, n: null, p: 'south', op: [] }, { ax: 'x', at: 12, from: 69, to: 79, n: null, p: 'coats', op: [] }, { ax: 'x', at: 21, from: 69, to: 79, n: 'coats', p: null, op: [] }, { ax: 'z', at: 69, from: 12, to: 21, n: null, p: 'coats', op: [] },
];
