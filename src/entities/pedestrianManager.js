import { HUMAN_PERSONAS, buildRealisticHuman } from './humanBuilder.js';

/**
 * Outdoor sidewalk pedestrians adding life to the storefront & cross street.
 * Count scales smoothly with graphics quality for Android performance.
 */
export function createPedestrianManager(scene) {
  const lanes = [
    { z: -15.6, xMin: -21, xMax: 21, dir: 1, speed: 1.55, personaIdx: 1 },
    { z: -16.8, xMin: -21, xMax: 21, dir: -1, speed: 1.4, personaIdx: 4 },
    { z: -26.2, xMin: -22, xMax: 22, dir: 1, speed: 1.65, personaIdx: 6 },
    { z: -27.2, xMin: -22, xMax: 22, dir: -1, speed: 1.5, personaIdx: 9 },
    { z: -16.0, xMin: -21, xMax: 21, dir: 1, speed: 1.35, personaIdx: 11 },
  ];

  const peds = lanes.map((lane, i) => {
    const human = buildRealisticHuman(HUMAN_PERSONAS[lane.personaIdx % HUMAN_PERSONAS.length], {
      expression: 'neutral',
    });
    human.root.position.set(lane.xMin + ((i * 9.3) % 34), 0, lane.z);
    human.root.rotation.y = lane.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    scene.add(human.root);
    return {
      human,
      z: lane.z,
      xMin: lane.xMin,
      xMax: lane.xMax,
      dir: lane.dir,
      speed: lane.speed,
    };
  });

  let maxActive = 4;

  return {
    setQuality(quality) {
      maxActive = quality === 'low' ? 2 : quality === 'high' ? 5 : 4;
      peds.forEach((p, idx) => {
        p.human.root.visible = idx < maxActive;
      });
    },
    update(dt, animT) {
      peds.forEach((p, idx) => {
        if (idx >= maxActive) return;
        p.human.root.position.x += p.dir * p.speed * dt;
        if (p.human.root.position.x > p.xMax) {
          p.dir = -1;
          p.human.root.rotation.y = -Math.PI / 2;
        } else if (p.human.root.position.x < p.xMin) {
          p.dir = 1;
          p.human.root.rotation.y = Math.PI / 2;
        }
        p.human.animate(dt, 'walk', animT, p.speed);
      });
    },
  };
}
