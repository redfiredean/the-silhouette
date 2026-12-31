// "Flashing lights: Off" in Settings. Anything in the game that flashes, blinks or flickers asks this first.
// The rule: light may go out quickly, but it only ever comes back slowly, so nothing can flash over and over
export const calm = { on: false, u: { value: 0 } }; // u is the same thing for shaders: 1 when calm
export const setCalm = v => { calm.on = v; calm.u.value = v ? 1 : 0; };
