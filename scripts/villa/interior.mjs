import { buildFridge } from './fridge.mjs'

export const interiorBlocks = [
  [-4.20, -3.28, -3.28, -1.72, 0], // Dining table
  [1.03, 3.15, -5.29, -4.32, 0], // Sofa
  [1.69, 2.63, -3.68, -3.10, 0], // Coffee table
  [-5.55, 0.79, -9.19, -8.30, 0], // Refrigerator and kitchen run
  [-4.65, -1.79, -6.98, -5.91, 0], // Island
  [-5.46, -3.07, -5.99, -4.21, 1], // Bed and headboard
  [-4.97, -2.73, -7.97, -7.46, 1], // Bedroom console
  [-5.20, -2.86, -2.68, -2.26, 1], // Bookcase
  [-2.98, -1.83, -1.85, -0.70, 1], // Reading chair
];

export function buildInterior(c) {
  const { THREE, box, cylinder, ball, beam, mesh, mat } = c;
  const ground = 0.16;
  const upper = 3.46;
  const material = (name, color, options = {}) => mat(`interior/${name}`, {
    color, roughness: 0.75, ...options,
  });
  const teak = material('honey teak', 0x9d6942, { texture: 'wood' });
  const walnut = material('smoked teak', 0x66452f, { texture: 'wood' });
  const rattan = material('woven cane', 0xcba578, { texture: 'linen' });
  const stone = material('ivory travertine', 0xd5bfa0, { texture: 'stone' });
  const bronze = material('aged brass', 0x957344, { roughness: 0.36, metalness: 0.66 });
  const black = material('charcoal enamel', 0x2b2d2a, { roughness: 0.32, metalness: 0.3 });
  const cabinet = material('sage lacquer', 0x6c7966, { roughness: 0.49 });
  const cream = material('oat linen', 0xe1d1b8, { texture: 'linen' });
  const ivory = material('ivory linen', 0xf0e5d4, { texture: 'linen' });
  const olive = material('olive linen', 0x757953, { texture: 'linen' });
  const terra = material('rust linen', 0xa85f46, { texture: 'linen' });
  const rug = material('sand woven rug', 0xbfa98b, { texture: 'linen' });
  const rugTrim = material('woven rug border', 0x8c7255, { texture: 'linen' });
  const ceramic = material('chalk ceramic', 0xd9c6a7, { roughness: 0.48 });
  const clay = material('fired clay', 0x9e6049);
  const soil = material('potting soil', 0x383127, { texture: 'stone' });
  const bulb = material('opal glass', 0xffe9b7, { roughness: 0.2 });
  const shade = material('linen lampshade', 0xe8d2aa, { texture: 'linen', doubleSided: true });
  const greens = [0x314e39, 0x496b43, 0x658353].map((color, index) => (
    material(`foliage ${index + 1}`, color, { roughness: 0.57, doubleSided: true })
  ));

  const quarterTurn = Math.PI / 2;
  const slabCache = new Map();

  function roundedPlan(w, d, radius) {
    const x = w / 2;
    const y = d / 2;
    const r = Math.min(radius, x, y);
    const shape = new THREE.Shape();
    shape.moveTo(-x + r, -y);
    shape.lineTo(x - r, -y);
    shape.quadraticCurveTo(x, -y, x, -y + r);
    shape.lineTo(x, y - r);
    shape.quadraticCurveTo(x, y, x - r, y);
    shape.lineTo(-x + r, y);
    shape.quadraticCurveTo(-x, y, -x, y - r);
    shape.lineTo(-x, -y + r);
    shape.quadraticCurveTo(-x, -y, -x + r, -y);
    return shape;
  }

  function slabGeometry(w, h, d, radius, bevel, hole) {
    const edge = Math.min(bevel, h / 4, w / 4, d / 4);
    const depth = h - 2 * edge;
    const shape = roundedPlan(w - 2 * edge, d - 2 * edge, Math.max(0.004, radius - edge));
    if (hole) shape.holes.push(hole);
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth, bevelEnabled: edge > 0, bevelThickness: edge, bevelSize: edge,
      bevelSegments: edge >= 0.022 ? 2 : 1, curveSegments: radius >= 0.10 ? 4 : 2, steps: 1,
    });
    geometry.translate(0, 0, -depth / 2);
    geometry.rotateX(-quarterTurn);
    return geometry;
  }

  function rounded(name, surface, x, y, z, w, h, d, radius, bevel = 0.025, ry = 0, rz = 0) {
    const key = [w, h, d, radius, bevel].join(',');
    if (!slabCache.has(key)) slabCache.set(key, slabGeometry(w, h, d, radius, bevel));
    return mesh(name, surface, slabCache.get(key), x, y, z, 0, ry, rz);
  }

  function clothGeometry(positions, indices) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  }

  function clothPiping(loop, radius) {
    const sides = 6;
    const positions = [];
    const indices = [];
    const up = new THREE.Vector3(0, 1, 0);
    const tangent = new THREE.Vector3();
    const outward = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const point = new THREE.Vector3();
    const points = loop.map((p) => new THREE.Vector3(...p));
    points.forEach((center, i) => {
      const next = (i + 1) % points.length;
      tangent.subVectors(points[next], points[(i + points.length - 1) % points.length]).normalize();
      outward.crossVectors(up, tangent).normalize();
      normal.crossVectors(tangent, outward);
      for (let j = 0; j < sides; j++) {
        const angle = j * Math.PI * 2 / sides;
        point.copy(center).addScaledVector(outward, radius * Math.cos(angle))
          .addScaledVector(normal, radius * Math.sin(angle));
        positions.push(point.x, point.y, point.z);
        const k = (j + 1) % sides;
        indices.push(i * sides + j, i * sides + k, next * sides + j,
          i * sides + k, next * sides + k, next * sides + j);
      }
    });
    return clothGeometry(positions, indices);
  }

  function cushionOutline(w, d, radius) {
    const x = w / 2 - radius;
    const z = d / 2 - radius;
    const corners = [[x, z], [-x, z], [-x, -z], [x, -z]];
    const loop = [];
    corners.forEach(([cx, cz], corner) => {
      const angle = corner * quarterTurn;
      for (let step = 0; step < 4; step++) {
        const t = angle + step * quarterTurn / 3;
        loop.push([cx + radius * Math.cos(t), cz + radius * Math.sin(t)]);
      }
      const [endX, endZ] = loop[loop.length - 1];
      const [nx, nz] = corners[(corner + 1) % corners.length];
      const startX = nx + radius * Math.cos(angle + quarterTurn);
      const startZ = nz + radius * Math.sin(angle + quarterTurn);
      for (let step = 1; step < 5; step++) {
        const t = step / 5;
        loop.push([endX + (startX - endX) * t, endZ + (startZ - endZ) * t]);
      }
    });
    return loop;
  }

  const seatProfile = [[0.34, -1], [0.66, -0.98], [0.86, -0.9], [0.96, -0.65],
    [0.99, -0.39], [1, 0.26], [0.985, 0.56], [0.93, 0.76], [0.82, 0.89],
    [0.64, 0.96], [0.39, 0.99]];
  const pillowProfile = [[0.35, -0.98], [0.62, -0.86], [0.8, -0.68], [0.93, -0.43],
    [0.985, -0.18], [1, 0], [0.985, 0.2], [0.93, 0.46], [0.8, 0.71],
    [0.62, 0.89], [0.35, 0.98]];

  function cushion(name, surface, trim, x, y, z, w, h, d, radius,
    { upright = false, seat = false, ry = 0, rz = 0, phase = 0 } = {}) {
    const depth = upright ? h : d;
    const halfThickness = (upright ? d : h) / 2;
    const outline = cushionOutline(w, depth, radius);
    const count = outline.length;
    const profile = seat ? seatProfile : pillowProfile;
    const seamRing = 5;
    const seam = [];
    const positions = [];
    const indices = [];
    profile.forEach(([scale, height], ring) => {
      outline.forEach(([px, pz], i) => {
        const u = px * 2 / w;
        const v = pz * 2 / depth;
        const swell = Math.sin((3 * u + 2.6 * v) * Math.PI + phase);
        const corner = Math.abs(u * v);
        const gather = swell * (0.03 + 0.03 * corner) * scale ** 3;
        const thickness = height + gather + 0.07 * u * v * scale ** 2;
        const point = [px * scale * (0.994 + 0.004 * swell),
          halfThickness * thickness, pz * scale * (0.994 - 0.004 * swell)];
        positions.push(...point);
        if (ring === seamRing) seam.push(point);
        if (ring === 0) return;
        const a = (ring - 1) * count + i;
        const b = (ring - 1) * count + (i + 1) % count;
        indices.push(a, a + count, b, b, a + count, b + count);
      });
    });
    const bottom = positions.length / 3;
    positions.push(0, -halfThickness, 0, 0, halfThickness, 0);
    const lastRing = (profile.length - 1) * count;
    for (let i = 0; i < count; i++) {
      const next = (i + 1) % count;
      indices.push(bottom, i, next, bottom + 1, lastRing + next, lastRing + i);
    }
    const body = clothGeometry(positions, indices);
    const piping = clothPiping(seam, seat ? 0.0034 : 0.0025);
    if (upright) {
      body.rotateX(quarterTurn);
      piping.rotateX(quarterTurn);
    }
    mesh(name, surface, body, x, y, z, 0, ry, rz);
    mesh(`${name} piping`, trim, piping, x, y, z, 0, ry, rz);
  }

  function clothPanel(name, surface, trim, z, xMin, xMax, halfDepth, radius,
    columns, rows, heightAt, thicknessAt, hemRadius, stripes = []) {
    const positions = [];
    const indices = [];
    const perimeter = [];
    const halfWidth = (xMax - xMin) / 2;
    const stripeHalfWidth = 0.0038;
    const samples = Array.from({ length: columns + 1 }, (_, i) => xMin + 2 * halfWidth * i / columns)
      .filter((x) => stripes.every((center) => Math.abs(x - center) > 0.009));
    for (const center of stripes) samples.push(center - stripeHalfWidth, center + stripeHalfWidth);
    samples.sort((a, b) => a - b);
    const bands = new Map(stripes.map((center) => [samples.indexOf(center - stripeHalfWidth), []]));
    const stride = samples.length;
    const layerSize = stride * (rows + 1);
    for (let j = 0; j <= rows; j++) {
      const v = halfDepth * (2 * j / rows - 1);
      for (let i = 0; i < stride; i++) {
        const u = samples[i] - xMin - halfWidth;
        const a = Math.max(0, (Math.abs(u) - halfWidth + radius) / radius);
        const b = Math.max(0, (Math.abs(v) - halfDepth + radius) / radius);
        const x = xMin + halfWidth + u - Math.sign(u) * radius * 0.27 * a * b ** 1.5;
        const depth = v - Math.sign(v) * radius * 0.27 * b * a ** 1.5;
        positions.push(x, heightAt(x, depth), depth);
        if (i === stride - 1 || j === rows) continue;
        const p = j * stride + i;
        const top = bands.get(i) ?? indices;
        top.push(p, p + stride, p + 1, p + 1, p + stride, p + stride + 1);
        indices.push(p + layerSize, p + layerSize + 1, p + layerSize + stride,
          p + layerSize + 1, p + layerSize + stride + 1, p + layerSize + stride);
      }
    }
    for (let i = 0; i < layerSize; i++) {
      const [x, y, depth] = positions.slice(i * 3, i * 3 + 3);
      positions.push(x, y - thicknessAt(x, depth), depth);
    }
    for (let i = 0; i < stride - 1; i++) perimeter.push(i);
    for (let j = 0; j < rows; j++) perimeter.push(j * stride + stride - 1);
    for (let i = stride - 1; i > 0; i--) perimeter.push(rows * stride + i);
    for (let j = rows; j > 0; j--) perimeter.push(j * stride);
    // The sewn edge has separate normals from the upper and lower cloth surfaces.
    const hem = perimeter.map((vertex, i) => {
      const a = 2 * layerSize + 2 * i;
      const b = 2 * layerSize + 2 * ((i + 1) % perimeter.length);
      const [x, y, depth] = positions.slice(vertex * 3, vertex * 3 + 3);
      positions.push(x, y, depth, x, positions[(vertex + layerSize) * 3 + 1], depth);
      indices.push(a, b, a + 1, b, b + 1, a + 1);
      return [x, y - 0.003, depth];
    });
    const stripeIndices = [...bands.values()];
    const body = clothGeometry(positions, indices.concat(...stripeIndices));
    body.setIndex(indices);
    mesh(name, surface, body, 0, 0, z);
    // Share the blanket's positions and normals across each woven stripe boundary.
    stripeIndices.forEach((band, i) => {
      const vertices = [...new Set(band)];
      const remap = new Map(vertices.map((vertex, index) => [vertex, index]));
      const geometry = new THREE.BufferGeometry();
      for (const attribute of ['position', 'normal']) {
        const { array } = body.getAttribute(attribute);
        const values = vertices.flatMap((vertex) => Array.from(array.subarray(vertex * 3, vertex * 3 + 3)));
        geometry.setAttribute(attribute, new THREE.Float32BufferAttribute(values, 3));
      }
      geometry.setIndex(band.map((vertex) => remap.get(vertex)));
      mesh(`Bed throw woven stripe ${i + 1}`, cream, geometry, 0, 0, z);
    });
    mesh(`${name} sewn hem`, trim, clothPiping(hem, hemRadius), 0, 0, z);
  }

  function bedCovers(z) {
    const edgeDrop = (x, depth) => {
      const foot = Math.max(0, (x + 3.191) / 0.092);
      const side = Math.max(0, (Math.abs(depth) - 0.794) / 0.089);
      return Math.hypot(foot, side);
    };
    const duvetHeight = (x, depth) => {
      const drop = edgeDrop(x, depth);
      const folds = Math.sin(20 * x + 4 * depth + 0.8) + 0.55 * Math.sin(34 * x - 5 * depth);
      const footFolds = Math.sin(21 * depth + 1.6) * Math.max(0, (x + 3.48) / 0.38);
      return 4.177 + 0.008 * Math.sin(8 * depth + 2.3 * x)
        + 0.004 * Math.sin(10 * x - 4 * depth)
        - 0.136 * drop ** 2.55 + 0.016 * drop ** 1.4 * (folds + footFolds);
    };
    clothPanel('Bed light linen duvet', ivory, cream, z, -4.582, -3.101, 0.883, 0.137,
      36, 40, duvetHeight, (x, depth) => 0.042 - 0.03 * Math.min(1, edgeDrop(x, depth)), 0.0036);

    const turnedHeight = (x, depth) => {
      const acrossFold = (x + 4.575) / 0.224;
      const roll = Math.sin(Math.PI * acrossFold) ** 2;
      return duvetHeight(x, depth) + 0.006 + roll * (0.027 + 0.004 * Math.cos(15 * depth));
    };
    clothPanel('Bed duvet turned edge', cream, ivory, z, -4.575, -4.351, 0.873, 0.067,
      10, 40, turnedHeight, (x) => 0.009 + 0.022 * Math.sin(Math.PI * (x + 4.575) / 0.224) ** 2, 0.0028);

    const throwHeight = (x, depth) => {
      const fold = Math.sin(35 * x + 5 * depth + 0.7 * Math.sin(6 * depth));
      return duvetHeight(x, depth) + 0.014 + 0.005 * fold
        + 0.007 * edgeDrop(x, depth) * Math.sin(48 * x + 3 * depth);
    };
    clothPanel('Bed terracotta throw', terra, terra, z, -3.659, -3.125, 0.876, 0.057,
      22, 40, throwHeight, () => 0.021, 0.0031, [-3.563, -3.536, -3.509]);
  }

  function bentTube(name, surface, points, radius) {
    const path = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)));
    return mesh(name, surface, new THREE.TubeGeometry(path, 14, radius, 8, false));
  }

  function wovenRug(name, x, floor, z, w, d, surface, radius) {
    rounded(`${name} bound edge`, rugTrim, x, floor + 0.009, z, w, 0.018, d, radius, 0.004);
    rounded(`${name} woven field`, surface, x, floor + 0.016, z,
      w - 0.087, 0.008, d - 0.087, radius - 0.04, 0.002);
  }

  function vessel(name, surface, x, y, z, radius, height, profile) {
    const points = profile.map(([r, h]) => new THREE.Vector2(r * radius, h * height));
    return mesh(name, surface, new THREE.LatheGeometry(points, 20), x, y, z);
  }

  const bowlProfile = [[0, 0], [0.45, 0], [0.56, 0.2], [0.85, 0.51], [1, 0.92],
    [0.97, 1], [0.88, 0.91], [0.76, 0.53], [0.48, 0.23], [0, 0.2]];
  const vaseProfile = [[0, 0], [0.48, 0], [0.8, 0.16], [1, 0.42], [0.82, 0.7],
    [0.4, 0.86], [0.35, 1], [0.25, 1], [0.27, 0.78], [0.39, 0.65], [0, 0.53]];

  function plant(name, x, floor, z, scale, count) {
    const potHeight = 0.32 * scale;
    const potProfile = [[0, 0], [0.68, 0], [0.79, 0.1], [0.94, 0.73], [1, 0.92],
      [0.99, 1], [0.88, 1], [0.84, 0.75], [0.65, 0.13], [0, 0.13]];
    vessel(`${name} clay pot`, clay, x, floor, z, 0.23 * scale, potHeight, potProfile);
    cylinder(`${name} soil`, soil, x, floor + potHeight * 0.89, z,
      0.198 * scale, 0.198 * scale, 0.016 * scale, 18);

    for (let i = 0; i < count; i++) {
      const angle = 0.43 + i * 2.39996;
      const dx = Math.cos(angle);
      const dz = Math.sin(angle);
      const spread = (0.1 + 0.08 * (i % 3)) * scale;
      const rise = (0.27 + 0.10 * ((i * 3) % 7)) * scale;
      const end = [x + dx * spread, floor + potHeight + rise, z + dz * spread];
      const surface = greens[i % greens.length];
      beam(`${name} stem ${i + 1}`, greens[0], [x, floor + potHeight * 0.88, z], end,
        0.009 * scale, 0.005 * scale, 6);

      const length = (0.29 + 0.038 * (i % 4)) * scale;
      const width = (0.071 + 0.013 * (i % 3)) * scale;
      const vertices = [];
      const faces = [];
      const segments = 7;
      for (let j = 0; j <= segments; j++) {
        const t = j / segments;
        const along = length * t;
        const lift = scale * (0.18 * Math.sin(t * Math.PI * 0.86) - 0.08 * t * t);
        const halfWidth = width * Math.max(0.01, Math.sin(Math.PI * t) ** 0.75);
        vertices.push(dx * along + dz * halfWidth, lift - halfWidth * 0.3, dz * along - dx * halfWidth,
          dx * along, lift, dz * along,
          dx * along - dz * halfWidth, lift - halfWidth * 0.3, dz * along + dx * halfWidth);
        if (j < segments) {
          const a = j * 3;
          faces.push(a, a + 1, a + 3, a + 1, a + 4, a + 3,
            a + 1, a + 2, a + 4, a + 2, a + 5, a + 4);
        }
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
      geometry.setIndex(faces);
      geometry.computeVertexNormals();
      mesh(`${name} leaf ${i + 1}`, surface, geometry, ...end);
    }
  }

  function localPlan(x, z, yaw) {
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    return (dx, y, dz) => [x + dx * cos + dz * sin, y, z - dx * sin + dz * cos];
  }

  function diningChair(name, x, z) {
    const yaw = Math.atan2(-3.74 - x, -2.5 - z);
    const at = localPlan(x, z, yaw);
    rounded(`${name} seat frame`, teak, ...at(0, 0.595, 0), 0.455, 0.068, 0.44,
      0.095, 0.016, yaw);
    rounded(`${name} seat pad`, cream, ...at(0, 0.639, 0.015), 0.412, 0.042, 0.366,
      0.10, 0.01, yaw);
    for (const side of [-1, 1]) {
      beam(`${name} front leg ${side}`, teak, at(side * 0.192, ground, 0.18),
        at(side * 0.164, 0.602, 0.148), 0.02, 0.026, 8);
      beam(`${name} back post ${side}`, teak, at(side * 0.194, ground, -0.208),
        at(side * 0.183, 0.981, -0.221), 0.019, 0.024, 8);
    }
    rounded(`${name} timber back frame`, teak, ...at(0, 0.89, -0.208), 0.44, 0.211, 0.077,
      0.036, 0.018, yaw);
    rounded(`${name} cane back`, rattan, ...at(0, 0.889, -0.17), 0.375, 0.142, 0.032,
      0.035, 0.007, yaw);
  }

  function dining() {
    const x = -3.74;
    const z = -2.50;
    rounded('Dining table sculpted apron', walnut, x, 0.861, z, 0.79, 0.105, 1.39, 0.26);
    rounded('Dining table racetrack top', teak, x, 0.926, z, 0.92, 0.078, 1.56, 0.32);
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) {
        beam(`Dining table tapered leg ${side} ${end}`, walnut,
          [x + side * 0.322, ground, z + end * 0.55],
          [x + side * 0.252, 0.865, z + end * 0.47], 0.034, 0.06, 12);
      }
    }
    for (const [index, px, pz] of [
      [1, -4.43, -2.91], [2, -4.43, -2.09], [3, -3.05, -2.91], [4, -3.05, -2.09],
      [5, x, -3.53], [6, x, -1.47],
    ]) diningChair(`Dining chair ${index}`, px, pz);

    rounded('Dining table linen runner', ivory, x, 0.967, z, 0.32, 0.007, 1.26, 0.055, 0.002);
    vessel('Dining centerpiece earthenware', clay, x, 0.971, z - 0.18, 0.11, 0.21, vaseProfile);
    vessel('Dining centerpiece shallow dish', ceramic, x, 0.971, z + 0.2, 0.121, 0.042, bowlProfile);
    for (let i = 0; i < 3; i++) {
      const end = [x + (i - 1) * 0.085, 1.37 + i * 0.045, z - 0.18 + (i - 1) * 0.04];
      beam(`Dining centerpiece stem ${i + 1}`, greens[0], [x, 1.12, z - 0.18], end, 0.004, 0.002, 6);
      ball(`Dining centerpiece leaf ${i + 1}`, greens[1], ...end, 0.038, 0.087, 0.023);
    }
  }

  function lampshade(name, x, y, z, width, height) {
    mesh(`${name} linen shade`, shade,
      new THREE.CylinderGeometry(width * 0.39, width / 2, height, 20, 1, true), x, y, z);
    cylinder(`${name} rim`, bronze, x, y + height / 2, z, width * 0.39, width * 0.39, 0.009, 20);
    ball(`${name} opal bulb`, bulb, x, y - height * 0.26, z, width * 0.15, height * 0.26, width * 0.15);
  }

  function lounge() {
    wovenRug('Living rug', 2.08, ground, -4.07, 2.43, 2.83, rug, 0.22);
    rounded('Sofa recessed oak plinth', walnut, 2.09, 0.231, -4.805, 2.01, 0.128, 0.856, 0.15);
    rounded('Sofa upholstered base', cream, 2.09, 0.371, -4.805, 2.12, 0.26, 0.97, 0.17, 0.055);
    rounded('Sofa continuous back', cream, 2.09, 0.714, -5.158, 2.12, 0.52, 0.264, 0.127, 0.057);
    for (const side of [-1, 1]) {
      rounded(`Sofa arm ${side}`, cream, 2.09 + side * 0.939, 0.622, -4.789,
        0.232, 0.372, 0.922, 0.115, 0.052);
      cushion(`Sofa seat cushion ${side}`, ivory, cream, 2.09 + side * 0.405, 0.538, -4.718,
        0.795, 0.156, 0.749, 0.117, { seat: true, phase: side });
      cushion(`Sofa back cushion ${side}`, cream, ivory, 2.09 + side * 0.407, 0.792, -5.003,
        0.794, 0.414, 0.179, 0.082, { upright: true, phase: side + 1 });
    }
    cushion('Sofa olive throw pillow', olive, olive, 1.49, 0.773, -4.868, 0.36, 0.33, 0.17,
      0.065, { upright: true, ry: -0.18, rz: -0.19, phase: 0.5 });
    cushion('Sofa rust throw pillow', terra, terra, 2.722, 0.751, -4.862, 0.33, 0.278, 0.17,
      0.068, { upright: true, ry: 0.24, rz: 0.17, phase: 2.4 });

    rounded('Coffee table oval foot', walnut, 2.16, 0.205, -3.39, 0.57, 0.072, 0.393, 0.19);
    cylinder('Coffee table pedestal', teak, 2.16, 0.344, -3.39, 0.142, 0.185, 0.236, 20);
    rounded('Coffee table travertine top', stone, 2.16, 0.485, -3.39, 0.94, 0.077, 0.58, 0.275);
    box('Coffee table book pages', ivory, 2.32, 0.541, -3.42, 0.22, 0.03, 0.16, 0, -0.17);
    box('Coffee table book cover', olive, 2.32, 0.559, -3.42, 0.231, 0.008, 0.171, 0, -0.17);
    vessel('Coffee table dark ceramic bowl', black, 1.978, 0.524, -3.36, 0.096, 0.052, bowlProfile);

    cylinder('Living lamp weighted foot', bronze, 3.17, 0.205, -4.059, 0.135, 0.151, 0.059, 20);
    bentTube('Living lamp curved stem', bronze, [[3.17, 0.23, -4.059], [3.17, 1.29, -4.059],
      [3.13, 1.69, -4.028], [2.94, 1.8, -4.017], [2.81, 1.68, -4.01]], 0.018);
    lampshade('Living lamp', 2.81, 1.565, -4.01, 0.31, 0.23);
    plant('Living bird of paradise', 3.04, ground, -5.93, 1.02, 9);
  }

  function kitchen() {
    buildFridge(c, { rounded, walnut, teak, bronze })
    rounded('Kitchen recessed toe kick', walnut, -1.90, 0.214, -8.779, 5.18, 0.108, 0.703, 0.035);
    rounded('Kitchen base cabinet carcass', walnut, -1.90, 0.648, -8.788, 5.29, 0.776, 0.756, 0.035);
    for (let bay = 0; bay < 6; bay++) {
      const x = -4.10 + bay * 0.88;
      for (const [drawer, y, h] of [['lower', 0.534, 0.506], ['top', 0.902, 0.212]]) {
        rounded(`Kitchen bay ${bay + 1} ${drawer} front`, cabinet,
          x, y, -8.391, 0.851, h, 0.049, 0.022, 0.01);
        box(`Kitchen bay ${bay + 1} ${drawer} pull`, bronze, x, y + h / 2 - 0.058,
          -8.358, 0.185, 0.018, 0.025);
      }
    }

    const sinkOpening = new THREE.Path();
    sinkOpening.moveTo(-1.093, -0.226);
    sinkOpening.lineTo(-1.093, 0.212);
    sinkOpening.lineTo(-0.413, 0.212);
    sinkOpening.lineTo(-0.413, -0.226);
    sinkOpening.closePath();
    mesh('Kitchen stone worktop with sink cutout', stone,
      slabGeometry(5.32, 0.068, 0.854, 0.048, 0.012, sinkOpening), -1.873, 1.048, -8.754);
    rounded('Kitchen inset sink basin', black, -2.626, 1.027, -8.746, 0.702, 0.029, 0.458, 0.022, 0.007);
    cylinder('Kitchen sink drain', bronze, -2.626, 1.045, -8.746, 0.044, 0.044, 0.006, 16);
    bentTube('Kitchen gooseneck faucet', bronze, [[-2.626, 1.082, -9.052], [-2.626, 1.313, -9.052],
      [-2.626, 1.424, -8.978], [-2.626, 1.403, -8.865], [-2.626, 1.328, -8.83]], 0.018);
    cylinder('Faucet base collar', bronze, -2.626, 1.099, -9.052, .031, .039, .034, 24)
    cylinder('Faucet mixing cartridge', bronze, -2.626, 1.148, -9.052, .026, .029, .08, 24)
    beam('Mixer handle', bronze, [-2.605, 1.144, -9.05], [-2.536, 1.18, -9.05], .009, .009)
    cylinder('Spout aerator', bronze, -2.626, 1.324, -8.83, .021, .021, .035, 24)
    cylinder('Recessed mesh outlet', black, -2.626, 1.306, -8.83, .016, .016, .003, 24)
    rounded('Kitchen glass induction hob', black, -0.443, 1.09, -8.716, 0.713, 0.014, 0.482, 0.052, 0.003);
    for (const [index, x, radius] of [[1, -0.602, 0.126], [2, -0.279, 0.092]]) {
      mesh(`Kitchen hob burner ${index}`, bronze, new THREE.RingGeometry(radius - 0.004, radius, 24),
        x, 1.100, -8.733, -quarterTurn);
    }
    // The kettle's foot sits just inside the large induction ring.
    const enamel = material('ocean enamel', 0x3d7171, { roughness: .31, metalness: .12 })
    const kettleX = -.602, kettleZ = -8.733
    vessel('Kettle enamel body', enamel, kettleX, 1.101, kettleZ, .114, .144,
      [[0, 0], [.75, 0], [.86, .035], [.98, .19], [1, .43], [.97, .66], [.84, .85], [.61, .98], [.55, 1], [0, 1]])
    cylinder('Kettle rim', bronze, kettleX, 1.244, kettleZ, .068, .071, .008, 32)
    cylinder('Kettle lid', enamel, kettleX, 1.251, kettleZ, .052, .067, .011, 32)
    cylinder('Kettle knob', walnut, kettleX, 1.267, kettleZ, .019, .014, .023, 24)
    const handle = []
    for (let i = 0; i <= 12; i++) {
      const angle = i * Math.PI / 12
      handle.push([kettleX + .091 * Math.cos(angle), 1.204 + .162 * Math.sin(angle), kettleZ])
    }
    bentTube('Arched walnut grip', walnut, handle, .012)
    for (const side of [-1, 1]) {
      cylinder('Kettle hinge', bronze, kettleX + side * .091, 1.207, kettleZ, .017, .017, .029, 16)
    }
    beam('Tapered pouring spout', enamel, [-.676, 1.157, -8.697], [-.762, 1.239, -8.663], .037, .016, 24)
    beam('Spout lip', bronze, [-.762, 1.239, -8.663], [-.771, 1.247, -8.660], .018, .018, 24)
    beam('Spout opening', black, [-.771, 1.247, -8.660], [-.772, 1.248, -8.659], .014, .014, 24)


    for (const x of [-4.46, -0.99]) {
      box(`Kitchen shelf support ${x}`, walnut, x, 1.853, -9.11, 0.061, 1.54, 0.078);
    }
    for (const [index, y] of [[1, 1.735], [2, 2.16]]) {
      rounded(`Kitchen open shelf ${index}`, teak, -2.725, y, -8.977, 3.56, 0.06, 0.351, 0.03);
    }
    for (let i = 0; i < 3; i++) {
      vessel(`Kitchen stacked bowl ${i + 1}`, ceramic, -4.07, 1.765 + i * 0.034, -8.923,
        0.12 - i * 0.008, 0.072, bowlProfile);
    }
    vessel('Kitchen shelf tall jar', ceramic, -2.075, 1.765, -8.955, 0.112, 0.247, vaseProfile);
    vessel('Kitchen shelf terracotta carafe', clay, -1.797, 1.765, -8.978, 0.085, 0.188, vaseProfile);
    vessel('Kitchen upper shelf porcelain dish', ceramic, -3.63, 2.19, -8.944, 0.13, 0.09, bowlProfile);
    vessel('Kitchen upper shelf olive vase', cabinet, -1.422, 2.19, -8.96, 0.103, 0.276, vaseProfile);
    rounded('Kitchen end grain cutting board', teak, -3.888, 1.096, -8.664, 0.49, 0.028, 0.31,
      0.062, 0.007, -0.17);

    rounded('Island dark recessed plinth', walnut, -3.22, 0.229, -6.54, 2.42, 0.137, 0.706, 0.10);
    rounded('Island radius base', teak, -3.22, 0.644, -6.541, 2.64, 0.836, 0.808, 0.177, 0.04);
    rounded('Island fluted screen backing', walnut, -3.22, 0.648, -6.158, 2.35, 0.813, 0.08, 0.04);
    for (let i = 0; i < 23; i++) {
      rounded(`Island teak fluting ${i + 1}`, teak, -4.32 + i * 0.1, 0.652, -6.102,
        0.071, 0.81, 0.042, 0.02, 0.009);
    }
    rounded('Island travertine top', stone, -3.22, 1.098, -6.445, 2.86, 0.099, 1.07, 0.26, 0.025);
    vessel('Island fruit bowl', walnut, -3.7, 1.148, -6.46, 0.177, 0.079, bowlProfile);
    for (const [i, x, z, surface] of [[1, -3.772, -6.43, olive], [2, -3.667, -6.46, olive],
      [3, -3.688, -6.537, clay]]) {
      ball(`Island fruit ${i}`, surface, x, 1.226, z, 0.046, 0.043, 0.046);
    }
    for (const [index, x] of [[1, -3.86], [2, -2.64]]) {
      const z = -5.54;
      rounded(`Island stool ${index} saddle`, rattan, x, 0.812, z, 0.431, 0.091, 0.405, 0.14);
      for (const side of [-1, 1]) {
        for (const end of [-1, 1]) {
          beam(`Island stool ${index} leg ${side} ${end}`, walnut,
            [x + 0.173 * side, ground, z + 0.163 * end],
            [x + 0.129 * side, 0.794, z + 0.126 * end], 0.022, 0.033, 8);
        }
      }
      beam(`Island stool ${index} footrest`, bronze, [x - 0.162, 0.408, z + 0.149],
        [x + 0.162, 0.408, z + 0.149], 0.016, 0.016, 8);
    }
  }

  function bedroom() {
    const z = -5.10;
    wovenRug('Bedroom jute rug', -3.81, upper, z, 3.34, 2.93, rug, 0.22);
    rounded('Bed recessed platform', walnut, -4.27, 3.565, z, 2.02, 0.177, 1.59, 0.16);
    rounded('Bed teak platform frame', teak, -4.23, 3.744, z, 2.31, 0.197, 1.78, 0.15, 0.033);
    rounded('Bed upholstered mattress', ivory, -4.185, 3.983, z, 2.11, 0.31, 1.71, 0.17, 0.067);
    rounded('Bed headboard teak frame', walnut, -5.36, 4.253, z, 1.075, 0.187, 1.78,
      0.19, 0.042, 0, quarterTurn);
    rounded('Bed headboard cane inset', rattan, -5.264, 4.315, z, 0.82, 0.058, 1.62,
      0.145, 0.012, 0, quarterTurn);
    for (const side of [-1, 1]) {
      cushion(`Bed sleeping pillow ${side}`, cream, ivory, -4.889, 4.198, z + side * 0.416,
        0.46, 0.143, 0.698, 0.138, { ry: side * 0.057, phase: side + 1 });
      cushion(`Bed olive cushion ${side}`, olive, olive, -4.577, 4.266, z + side * 0.407,
        0.253, 0.177, 0.50, 0.092, { ry: side * 0.11, rz: -0.42, phase: side + 2 });
    }
    bedCovers(z);

    for (const [label, pz] of [['south', z + 1.193], ['north', z - 1.193]]) {
      cylinder(`Bedside ${label} inset foot`, walnut, -5.03, 3.541, pz, 0.188, 0.193, 0.149, 18);
      cylinder(`Bedside ${label} drum`, teak, -5.03, 3.758, pz, 0.221, 0.213, 0.412, 20);
      rounded(`Bedside ${label} stone cap`, stone, -5.03, 3.977, pz, 0.46, 0.04, 0.46, 0.227);
      vessel(`Bedside ${label} ceramic lamp base`, ceramic, -5.096, 3.998, pz, 0.076, 0.163, vaseProfile);
      cylinder(`Bedside ${label} lamp stem`, bronze, -5.096, 4.16, pz, 0.012, 0.012, 0.129, 10);
      lampshade(`Bedside ${label} lamp`, -5.096, 4.282, pz, 0.275, 0.181);
    }

    rounded('Bedroom console legs plinth', walnut, -3.85, 3.54, -7.735, 2.07, 0.144, 0.35, 0.09);
    rounded('Bedroom console teak cabinet', teak, -3.85, 3.877, -7.735, 2.24, 0.582, 0.47, 0.058);
    for (const [i, x] of [[1, -4.56], [2, -3.85], [3, -3.14]]) {
      rounded(`Bedroom console cane door ${i}`, rattan, x, 3.869, -7.5, 0.664, 0.439, 0.039, 0.038);
      box(`Bedroom console brass pull ${i}`, bronze, x + 0.215, 3.9, -7.476, 0.095, 0.022, 0.025);
    }
    rounded('Bedroom console travertine cap', stone, -3.85, 4.176, -7.735,
      2.24, 0.054, 0.47, 0.057, 0.01);
    bedroomArt();
    vessel('Bedroom console earthenware', clay, -4.705, 4.205, -7.699, 0.118, 0.309, vaseProfile);
    plant('Bedroom leafy ginger', -1.75, upper, -7.34, 0.92, 8);
  }

  function bedroomArt() {
    const x = -3.72;
    const y = 4.865;
    const z = -7.778;
    box('Bedroom artwork recessed timber frame', walnut, x, y, z, 1.346, 1.328, 0.067);
    box('Bedroom artwork linen ground', cream, x, y, z + 0.037, 1.242, 1.225, 0.018);
    mesh('Bedroom artwork terracotta sun', clay, new THREE.CircleGeometry(0.215, 36),
      x + 0.248, y + 0.235, z + 0.048);

    const ridge = new THREE.Shape();
    ridge.moveTo(-0.621, -0.612);
    ridge.lineTo(-0.621, -0.147);
    ridge.bezierCurveTo(-0.436, -0.158, -0.33, 0.338, -0.108, 0.284);
    ridge.bezierCurveTo(0.162, 0.218, 0.216, -0.23, 0.621, -0.272);
    ridge.lineTo(0.621, -0.612);
    ridge.closePath();
    mesh('Bedroom artwork olive ridge', olive, new THREE.ShapeGeometry(ridge, 12), x, y, z + 0.049);

    const coast = new THREE.Shape();
    coast.moveTo(-0.621, -0.612);
    coast.lineTo(-0.621, -0.409);
    coast.bezierCurveTo(-0.187, -0.234, -0.095, -0.507, 0.126, -0.412);
    coast.bezierCurveTo(0.316, -0.332, 0.356, -0.151, 0.621, -0.227);
    coast.lineTo(0.621, -0.612);
    coast.closePath();
    mesh('Bedroom artwork ochre shoreline', rattan, new THREE.ShapeGeometry(coast, 12), x, y, z + 0.05);
  }

  function reading() {
    wovenRug('Reading rug', -3.35, upper, -1.38, 3.58, 1.87, rug, 0.25);
    const shelfX = -4.03;
    const shelfZ = -2.47;
    rounded('Reading bookcase inset plinth', walnut, shelfX, 3.518, shelfZ,
      2.19, 0.115, 0.339, 0.042);
    box('Reading bookcase teak back', walnut, shelfX, 4.145, -2.652, 2.30, 1.239, 0.037);
    for (let i = 0; i < 4; i++) {
      const x = -5.16 + i * 0.753;
      rounded(`Reading bookcase upright ${i + 1}`, teak, x, 4.145, shelfZ,
        0.075, 1.188, 0.407, 0.021, 0.009);
    }
    const covers = [terra, olive, cream, walnut, clay, rattan];
    for (let row = 0; row < 4; row++) {
      const y = 3.595 + row * 0.388;
      rounded(`Reading teak shelf ${row + 1}`, teak, shelfX, y, shelfZ, 2.34, 0.066, 0.42, 0.041, 0.012);
      if (row === 3) break;
      for (let bay = 0; bay < 3; bay++) {
        const x = -5.035 + bay * 0.753;
        const count = 3 + (row + bay * 2) % 4;
        for (let i = 0; i < count; i++) {
          const h = 0.16 + 0.025 * ((i * 3 + bay + row) % 6);
          const px = x + i * 0.072;
          const prefix = `Reading shelf book ${row + 1}-${bay + 1}-${i + 1}`;
          const cover = covers[(i + bay + row * 2) % covers.length];
          box(`${prefix} page block`, ivory, px, y + 0.034 + h / 2, -2.465, 0.058, h, 0.196);
          rounded(`${prefix} spine`, cover, px, y + 0.034 + h / 2, -2.357,
            0.064, h + 0.011, 0.025, 0.009, 0.004);
        }
        if ((row + bay) % 2 === 0) {
          vessel(`Reading shelf ceramic ${row + 1}-${bay + 1}`, ceramic, x + 0.505,
            y + 0.034, -2.459, 0.084, 0.129, row === 1 ? bowlProfile : vaseProfile);
        }
      }
    }

    const yaw = -0.53;
    const at = localPlan(-2.405, -1.275, yaw);
    rounded('Reading chair rounded ash frame', teak, ...at(0, 3.827, 0),
      0.87, 0.145, 0.805, 0.18, 0.033, yaw);
    cushion('Reading chair deep seat', cream, ivory, ...at(0, 3.943, 0.058),
      0.723, 0.161, 0.704, 0.141, { seat: true, ry: yaw, phase: 0.8 });
    rounded('Reading chair crescent back', olive, ...at(0, 4.141, -0.337),
      0.846, 0.593, 0.206, 0.101, 0.049, yaw);
    for (const side of [-1, 1]) {
      rounded(`Reading chair upholstered arm ${side}`, olive, ...at(side * 0.367, 4.058, -0.042),
        0.139, 0.219, 0.642, 0.066, 0.03, yaw);
      for (const end of [-1, 1]) {
        beam(`Reading chair splayed leg ${side} ${end}`, walnut,
          at(side * 0.387, upper, end * 0.356), at(side * 0.31, 3.811, end * 0.28), 0.025, 0.043, 10);
      }
    }
    cushion('Reading chair lumbar cushion', terra, terra, ...at(0, 4.105, -0.197),
      0.455, 0.23, 0.159, 0.064, { upright: true, ry: yaw + 0.14, phase: 1.5 });
    cylinder('Reading side table inset base', walnut, -3.48, 3.519, -1.235, 0.169, 0.219, 0.104, 22);
    cylinder('Reading side table tapered stem', teak, -3.48, 3.71, -1.235, 0.114, 0.193, 0.351, 22);
    rounded('Reading side table stone top', stone, -3.48, 3.906, -1.235, 0.558, 0.067, 0.48, 0.23);
    vessel('Reading tea cup', ceramic, -3.53, 3.94, -1.243, 0.063, 0.079, bowlProfile);
    plant('Reading kentia palm', -1.03, upper, -1.05, 1.08, 10);
  }

  dining();
  lounge();
  kitchen();
  bedroom();
  reading();
}
