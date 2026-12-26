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
