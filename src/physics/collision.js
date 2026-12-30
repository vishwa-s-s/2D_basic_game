/**
 * Circle-vs-AABB collision solver so the player Service Robot slides smoothly
 * along racks, the billing counter, and interior store walls without ever
 * clipping or walking through them.
 */
export function resolveCircleCollisions(pos, radius, colliders, halfW, halfD) {
  const minX = -halfW + radius;
  const maxX = halfW - radius;
  const minZ = -halfD + radius;
  const maxZ = halfD - radius;

  // Two passes stabilize corner slides between adjacent boxes and walls
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      const closestX = Math.max(c.x1, Math.min(pos.x, c.x2));
      const closestZ = Math.max(c.z1, Math.min(pos.z, c.z2));
      let dx = pos.x - closestX;
      let dz = pos.z - closestZ;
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
        const dBottom = canBottom ? Math.abs(c.z2 - pos.z) : Infinity;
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

export function isPositionBlocked(x, z, radius, colliders, halfW, halfD) {
  if (x < -halfW + radius || x > halfW - radius || z < -halfD + radius || z > halfD - radius) {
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
