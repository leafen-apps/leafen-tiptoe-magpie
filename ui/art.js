// What the pictures don't say themselves, as parts of their width and height:
// where a footing's top line runs, and where the bird's feet and tail are.
const spots = (list) => Object.fromEntries(Object.entries(list).map(([name, [x, y, tx, ty]]) =>
  [name, { x: x / 300, y: y / 300, tail: tx === undefined ? null : { x: (tx - x) / 300, y: (y - ty) / 300 } }]));

export const bird = {
  high: 76,                                // steps from the picture's top to its foot
  hangs: 59,                               // from the claws that cling to the feet
  poses: spots({
    //          feet      tail
    rise:       [142, 283, 104, 230],
    top:        [160, 242, 92, 204],
    fall:       [152, 281, 84, 228],
    tiptoe:     [163, 266, 118, 216],
    "tiptoe-2": [143, 258, 100, 200],
    cling:      [162, 285, 112, 272],
    "cling-2":  [142, 255, 158, 240],
    "fly-up":   [150, 270, 74, 186],
    "fly-down": [155, 246, 70, 150],
    dizzy:      [145, 245],
    cheer:      [143, 262, 80, 214],
    sit:        [140, 246, 50, 222],
    open:       [148, 288, 98, 236],
    dip:        [178, 284, 62, 215],
    gather:     [151, 267, 40, 240],
    soar:       [158, 288, 134, 232],
    reach:      [188, 276, 78, 232],
    turn:       [150, 254],
    hugged:     [172, 246],
    hover:      [136, 262, 78, 208],
    "fly-mid":  [150, 246, 62, 176],
    climb:      [156, 230, 52, 186],
    land:       [138, 228, 50, 188],
  }),
};

// Where the grown ones' feet are, as parts of their pictures.
export const grown = { "friend-up": [0.46, 0.88], "friend-down": [0.56, 0.72], "friend-land": [0.73, 0.72], "friend-cheer": [0.6, 0.71], "friend-tilt": [0.72, 0.9], "friend-preen": [0.74, 0.9], perch: [0.55, 0.9] };

// The top line stands from `from` to `to`, `top` down from the picture's edge.
export const steps = {
  "step-branch": { from: 0.03, to: 0.965, top: 0.338 },
  "step-branch-4": { from: 0.03, to: 0.965, top: 0.305 },
  "step-branch-5": { from: 0.03, to: 0.965, top: 0.385 },
  "step-cloud-4": { from: 0.03, to: 0.965, top: 0.318 },
  "step-branch-2": { from: 0.03, to: 0.965, top: 0.352 },
  "step-branch-3": { from: 0.03, to: 0.965, top: 0.35 },
  "stone-2": { from: 0.03, to: 0.965, top: 0.335 },
  "step-straw": { from: 0.03, to: 0.965, top: 0.36 },
  "step-cloud": { from: 0.03, to: 0.965, top: 0.338 },
  "step-dusk": { from: 0.03, to: 0.965, top: 0.338 },
  "step-star": { from: 0.03, to: 0.965, top: 0.338 },
  "step-moon": { from: 0.03, to: 0.965, top: 0.338 },
  "step-bridge": { from: 0.03, to: 0.965, top: 0.29 },
  "stone-frost": { from: 0.04, to: 0.955, top: 0.34 },
  "stone-star": { from: 0.04, to: 0.955, top: 0.34 },
  leaf: { from: 0.03, to: 0.965, top: 0.345 },
  kite: { from: 0.03, to: 0.965, top: 0.262 },
  drum: { from: 0.07, to: 0.93, top: 0.19 },
  stone: { from: 0.1, to: 0.88, top: 0.235 },
  grumble: { from: 0.05, to: 0.95, top: 0.34 },
};
