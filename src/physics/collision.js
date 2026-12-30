/**
 * Circle-vs-AABB collision solver supporting both symmetric store half-bounds
 * (halfW, halfD) and explicit { minX, maxX, minZ, maxZ } world bounds so the
 * player Service Robot, shoppers, and bots slide smoothly along walls, racks,
 * checkout counter, storage partitions, and outdoor storefronts.
 */
export function resolveCircleCollisions(pos, radius, colliders, boundsOrHalfW, maybeHalfD) {
  let minX;
  let maxX;
  let minZ;
  let maxZ;

  if (boundsOrHalfW && typeof boundsOrHalfW === 'object') {
    minX = boundsOrHalfW.minX + radius;
    maxX = boundsOrHalfW.maxX - radius;
    minZ = boundsOrHalfW.minZ + radius;
    maxZ = boundsOrHalfW.maxZ - radius;
  } else {
    minX = -boundsOrHalfW + radius;
    maxX = boundsOrHalfW - radius;
    minZ = -maybeHalfD + radius;
    maxZ = maybeHalfD - radius;
  }

  // Two passes stabilize corner slides between adjacent boxes and walls
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      const closestX = Math.max(c.x1, Math.min(pos.x, c.x2));
      const closestZ = Math.max(c.z1, Math.min(pos.z, c.z2));
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq >= radius * radius) continue;

      if (distSq > 1e-8) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        pos.x += (dx / dist) * push;
        pos.z += (dz / dist) * push;
      } else {
        // Center landed inside box: push out toward nearest open (non-wall-pinched) face
        const canLeft = c.x1 - radius >= minX;
        const canRight = c.x2 + radius <= maxX;
        const canTop = c.z1 - radius >= minZ;
        const canBottom = c.z2 + radius <= maxZ;
        const dLeft = canLeft ? Math.abs(pos.x - c.x1) : Infinity;
        const dRight = canRight ? Math.abs(c.x2 - pos.x) : Infinity;
        const dTop = canTop ? Math.abs(pos.z - c.z1) : Infinity;
        const dBottom = canBottom ? Math.abs(pos.z - c.z2) : Infinity;
        const minPen = Math.min(dLeft, dRight, dTop, dBottom);
        if (minPen === dRight) pos.x = c.x2 + radius;
        else if (minPen === dLeft) pos.x = c.x1 - radius;
        else if (minPen === dTop) pos.z = c.z1 - radius;
        else pos.z = c.z2 + radius;
      }
    }

    pos.x = Math.max(minX, Math.min(maxX, pos.x));
    pos.z = Math.max(minZ, Math.min(maxZ, pos.z));
  }

  return pos;
}

export function isPositionBlocked(x, z, radius, colliders, boundsOrHalfW, maybeHalfD) {
  let minX;
  let maxX;
  let minZ;
  let maxZ;

  if (boundsOrHalfW && typeof boundsOrHalfW === 'object') {
    minX = boundsOrHalfW.minX + radius;
    maxX = boundsOrHalfW.maxX - radius;
    minZ = boundsOrHalfW.minZ + radius;
    maxZ = boundsOrHalfW.maxZ - radius;
  } else {
    minX = -boundsOrHalfW + radius;
    maxX = boundsOrHalfW - radius;
    minZ = -maybeHalfD + radius;
    maxZ = maybeHalfD - radius;
  }

  if (x < minX || x > maxX || z < minZ || z > maxZ) {
    return true;
  }
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    const cx = Math.max(c.x1, Math.min(x, c.x2));
    const cz = Math.max(c.z1, Math.min(z, c.z2));
    const dx = x - cx;
    const dz = z - cz;
    if (dx * dx + dz * dz < radius * radius) return true;
  }
  return false;
}
