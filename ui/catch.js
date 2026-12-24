// The mother's catch: how long she holds it, and how far both sink meanwhile.
const ease = (at) => { const part = Math.min(1, Math.max(0, at)); return part * part * (3 - 2 * part); };
export const catches = 0.42;
export const sinking = (age) => 15 * Math.sin(Math.min(1, age / 0.12) * Math.PI / 2) * (1 - ease((age - 0.32) / 0.12));
