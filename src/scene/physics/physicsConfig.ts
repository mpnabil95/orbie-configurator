// CR-PHYS-01 tuning. 1 physics unit = 0.1 scene unit = 10 mm.
// Masses are relative and deliberately compressed: real ratios stretch jointed chains.
export const PHYSICS_SCALE = 10;
export const PHYSICS_CONFIG = {
  // About a quarter of true gravity at this scale, for a calmer swing.
  gravity: -245,
  timestep: 1 / 120,
  maxFrameDelta: 1 / 30,
  solverIterations: 10,
  linearDamping: 0.6,
  mass: {
    metalLink: 1, plasticLink: 0.8,
    smallRing: 1, largeRing: 1.5, figureEight: 2, splitRing: 3,
    smallCharm: 1.5, mediumCharm: 2, largeCharm: 3, resin: 4, base: 4,
  },
  angularDamping: { link: 1.5, connector: 1.2, charm: 0.8, base: 1 },
  twistStiffness: 600,
  twistDamping: 30,
  // Past this swing the spring lets go: near upside down it holds a part up instead of turning it.
  twistMaxSwing: Math.PI * 2 / 3,
  // Pairs closer than this in the edit pose never collide (physics units).
  contactMargin: 0.01,
  // Spring rates are per unit of the grabbed body's mass.
  drag: { stiffness: 1500, damping: 50, maxForce: 8000 },
  base: { reach: 8, speed: 40 },
  // Sideways start speed after the held part changes, so nothing balances upright on it.
  anchor: { nudge: 3 },
  shake: { amplitude: 1.2, frequency: 2.5, decay: 0.5, duration: 1.6 },
} as const;
