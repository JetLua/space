export function buildShell(c) {
  const { box, mat } = c;
  const concrete = 'shell-concrete';
  const floor = 'shell-floor';
  const frame = 'shell-frame';
  const glass = 'shell-glass';
  const skyGlass = 'shell-sky-glass';
  const coping = 'shell-coping';
  const screenTrim = 'shell-screen-trim';
  const stairWood = 'shell-stair-wood';
  const oak = ['shell-oak', 'shell-oak-light', 'shell-oak-dark'];

  mat(concrete, { color: 0xbab4a9, roughness: 0.85 });
  mat(floor, { color: 0xd7d1c5, texture: 'travertine', roughness: 0.72 });
  mat(frame, { color: 0x443e37, roughness: 0.49, metalness: 0.55 });
  mat(glass, { color: 0xb3cbd1, roughness: 0.2, alpha: 0.19, doubleSided: true });
  mat(skyGlass, { color: 0xc6dce5, roughness: 0.32, alpha: 0.17, doubleSided: true });
  mat(coping, { color: 0x9f9484, roughness: 0.65, metalness: 0.22 });
  mat(screenTrim, { color: 0x73614c, roughness: 0.73 });
  mat(stairWood, { color: 0x967451, roughness: 0.73, texture: 'wood' });
  for (const [index, color] of [0x887d6e, 0x988a77, 0x7d7164].entries()) {
    mat(oak[index], { color, texture: 'wood', roughness: 0.73 });
  }

  const groundY = 0.16;
  const upperY = 3.46;
  const soffitY = 3.20;
  const roofSoffitY = 6.58;
  const roofY = 6.80;
  const upperBack = -9.25;
  const upperFront = 0.25;
  const holeLeft = 3.75;
  const holeRight = 5.70;
  const holeBack = -7.55;
  const holeFront = -1.55;

  function solid(name, material, x0, x1, y0, y1, z0, z1) {
    box(`shell-${name}`, material,
      (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2,
      x1 - x0, y1 - y0, z1 - z0);
  }

  function glazing(name, x, z, width, y0, y1, panes, sideways = false) {
    const jamb = 0.055;
    const bay = (width - jamb) / panes;

    function part(label, material, u, y, span, height, depth) {
      box(`shell-${name}-window-${label}`, material,
        x + (sideways ? 0 : u), y, z + (sideways ? u : 0),
        sideways ? depth : span, height, sideways ? span : depth);
    }

    part('sill', frame, 0, y0 + jamb / 2, width, jamb, 0.10);
    part('head', frame, 0, y1 - jamb / 2, width, jamb, 0.10);
    for (let i = 0; i <= panes; i += 1) {
      const u = -width / 2 + jamb / 2 + i * bay;
      part(`jamb-${i}`, frame, u, (y0 + y1) / 2, jamb, y1 - y0 - 2 * jamb, 0.10);
      if (i < panes) {
        part(`pane-${i}`, glass, u + bay / 2, (y0 + y1) / 2,
          bay - jamb, y1 - y0 - 2 * jamb, 0.022);
      }
    }
  }

  function sideWall(name, x0, x1, back, front, y0, y1, window) {
    const [windowBack, windowFront, sill, head, panes] = window;
    solid(`${name}-back`, concrete, x0, x1, y0, y1, back, windowBack);
    solid(`${name}-front`, concrete, x0, x1, y0, y1, windowFront, front);
    solid(`${name}-sill`, concrete, x0, x1, y0, sill, windowBack, windowFront);
    solid(`${name}-header`, concrete, x0, x1, head, y1, windowBack, windowFront);
    glazing(name, (x0 + x1) / 2, (windowBack + windowFront) / 2,
      windowFront - windowBack, sill, head, panes, true);
  }

  solid('ground-slab', floor, -6, 6, 0, groundY, -9.5, 0);
  for (const [side, x0, x1] of [['left', -6, -5.55], ['right', 5.55, 6]]) {
    solid(`ground-front-pier-${side}`, concrete, x0, x1, groundY, soffitY, -0.44, 0);
  }
  glazing('ground-front-left', -4.275, -0.16, 2.55, groundY, soffitY, 1);
  glazing('ground-front-right', 4.275, -0.16, 2.55, groundY, soffitY, 1);

  sideWall('ground-left', -6, -5.76, -9.26, -0.44, groundY, soffitY,
    [-7.64, -1.42, 0.54, 2.89, 3]);
  sideWall('ground-right', 5.76, 6, -9.26, -0.44, groundY, soffitY,
    [-8.28, -1.62, 0.69, 2.89, 4]);

  solid('ground-back-sill', concrete, -6, 6, groundY, 0.59, -9.5, -9.26);
  solid('ground-back-header', concrete, -6, 6, 2.88, soffitY, -9.5, -9.26);
  for (const [index, [x0, x1]] of [[-6, -4.95], [-0.72, 0.72], [4.95, 6]].entries()) {
    solid(`ground-back-pier-${index}`, concrete, x0, x1, 0.59, 2.88, -9.5, -9.26);
  }
  glazing('ground-back-left', -2.835, -9.38, 4.23, 0.59, 2.88, 2);
  glazing('ground-back-right', 2.835, -9.38, 4.23, 0.59, 2.88, 2);
  solid('ground-back-cap', concrete, -6, 6, soffitY, 3.32, -9.5, upperBack);

  // The rear slab also forms the top landing and the exit to the left.
  solid('upper-slab-main', floor, -6, holeLeft, soffitY, upperY, upperBack, upperFront);
  solid('upper-slab-right', floor, holeRight, 6, soffitY, upperY, upperBack, upperFront);
  solid('upper-slab-front', floor, holeLeft, holeRight, soffitY, upperY, holeFront, upperFront);
  solid('upper-slab-landing', floor, holeLeft, holeRight, soffitY, upperY, upperBack, holeBack);

  glazing('upper-front', 0, -0.03, 11.66, upperY, roofSoffitY, 6);
  solid('upper-front-return-left', concrete, -6, -5.83, upperY, roofSoffitY, -0.18, 0.14);
  solid('upper-front-return-right', concrete, 5.83, 6, upperY, roofSoffitY, -0.18, 0.14);
  sideWall('upper-left', -6, -5.76, -9.01, -0.18, upperY, roofSoffitY,
    [-7.77, -1.50, 4.03, 6.34, 4]);
  sideWall('upper-right', 5.76, 6, -9.01, -0.18, upperY, roofSoffitY,
    [-8.17, -1.41, 4.24, 6.34, 4]);
  solid('upper-back-sill', concrete, -6, 6, upperY, 4.09, upperBack, -9.01);
  solid('upper-back-header', concrete, -6, 6, 6.34, roofSoffitY, upperBack, -9.01);
  solid('upper-back-pier-left', concrete, -6, -4.88, 4.09, 6.34, upperBack, -9.01);
  solid('upper-back-pier-right', concrete, 4.88, 6, 4.09, 6.34, upperBack, -9.01);
  glazing('upper-back', 0, -9.13, 9.76, 4.09, 6.34, 5);

  mat('shell-screen-lining', { color: 0x3d3832, roughness: 0.85, alpha: 0.58 });
  solid('solar-screen-lining', 'shell-screen-lining', -5.82, 5.82, 3.45, 6.62, 0.063, 0.069);
  const slats = 120;
  const pitch = 12 / slats;
  for (let i = 0; i < slats; i += 1) {
    const x = -6 + (i + 0.5) * pitch;
    const finish = i % 7 === 2 ? oak[1] : i % 11 === 4 ? oak[2] : oak[0];
    solid(`front-slat-${i}`, finish, x - 0.035, x + 0.035, 3.43, 6.72, 0.105, 0.235);
  }
  solid('screen-rail-low', screenTrim, -6, 6, 4.36, 4.40, 0.20, upperFront);
  solid('screen-rail-high', screenTrim, -6, 6, 6.10, 6.14, 0.20, upperFront);

  const skyLeft = -1.90;
  const skyRight = 1.90;
  const skyBack = -6.84;
  const skyFront = -4.80;
  const roofDeckY = 6.72;
  solid('roof-left', concrete, -6, skyLeft, roofSoffitY, roofDeckY, upperBack, upperFront);
  solid('roof-right', concrete, skyRight, 6, roofSoffitY, roofDeckY, upperBack, upperFront);
  solid('roof-back', concrete, skyLeft, skyRight, roofSoffitY, roofDeckY, upperBack, skyBack);
  solid('roof-front', concrete, skyLeft, skyRight, roofSoffitY, roofDeckY, skyFront, upperFront);
  solid('roof-coping-front', coping, -6, 6, roofDeckY, roofY, 0.06, upperFront);
  solid('roof-coping-back', coping, -6, 6, roofDeckY, roofY, upperBack, upperBack + 0.15);
  solid('roof-coping-left', coping, -6, -5.85, roofDeckY, roofY, upperBack + 0.15, 0.06);
  solid('roof-coping-right', coping, 5.85, 6, roofDeckY, roofY, upperBack + 0.15, 0.06);

  const skyFrame = 0.07;
  solid('skylight-frame-front', frame, skyLeft - skyFrame, skyRight + skyFrame,
    roofDeckY, roofY, skyFront, skyFront + skyFrame);
  solid('skylight-frame-back', frame, skyLeft - skyFrame, skyRight + skyFrame,
    roofDeckY, roofY, skyBack - skyFrame, skyBack);
  solid('skylight-frame-left', frame, skyLeft - skyFrame, skyLeft,
    roofDeckY, roofY, skyBack, skyFront);
  solid('skylight-frame-right', frame, skyRight, skyRight + skyFrame,
    roofDeckY, roofY, skyBack, skyFront);
  solid('skylight-mullion', frame, -0.03, 0.03, roofDeckY, roofY, skyBack, skyFront);
  solid('skylight-pane-left', skyGlass, skyLeft, -0.03, 6.75, 6.77, skyBack, skyFront);
  solid('skylight-pane-right', skyGlass, 0.03, skyRight, 6.75, 6.77, skyBack, skyFront);

  const stairLeft = 3.95;
  const stairRight = 5.55;
  const stairFront = -2;
  const risers = 20;
  const rise = (upperY - groundY) / risers;
  const run = (stairFront - holeBack) / risers;
  const treadThickness = 0.043;
  const handrailHeight = 0.92;
  const guardHeight = 1.06;
  const stringerThickness = 0.21;
  const stairRun = stairFront - holeBack;
  const stairRise = upperY - groundY;
  const stairAngle = Math.atan2(stairRise, stairRun);

  for (let i = 0; i < risers; i += 1) {
    const front = stairFront - i * run;
    const back = i === risers - 1 ? holeBack : front - run;
    const top = i === risers - 1 ? upperY : groundY + (i + 1) * rise;
    solid(`stair-riser-${i}`, concrete, stairLeft, stairRight,
      top - rise, top - treadThickness, back, front);
    solid(`stair-tread-${i}`, stairWood, stairLeft, stairRight,
      top - treadThickness, top, back, front + 0.012);
  }

  for (const [side, x] of [['left', stairLeft + 0.19], ['right', stairRight - 0.19]]) {
    const startY = groundY - (stringerThickness / 2) / Math.cos(stairAngle);
    box(`shell-stair-stringer-${side}`, concrete,
      x, startY + stairRise / 2, (stairFront + holeBack) / 2,
      0.19, stringerThickness, Math.hypot(stairRise, stairRun), stairAngle);
  }

  function rail(name, a, b, radius) {
    c.beam(`shell-${name}`, frame, a, b, radius, radius, 12);
  }

  for (const [side, x] of [['left', stairLeft + 0.047], ['right', stairRight - 0.047]]) {
    const firstY = groundY + rise + handrailHeight;
    const railFront = stairFront - run / 2;
    const railBack = holeBack + run / 2;
    const lastY = upperY + handrailHeight;
    rail(`stair-handrail-${side}`, [x, firstY, railFront], [x, lastY, railBack], 0.026);
    rail(`stair-handrail-return-${side}`, [x, lastY, railBack], [x, lastY, holeBack], 0.026);
    for (let i = 0; i < risers; i += 1) {
      const z = railFront - i * run;
      const y = groundY + (i + 1) * rise;
      for (const [index, offset] of [-run / 3, 0, run / 3].entries()) {
        const capY = lastY - Math.max(0, z + offset - railBack) * rise / run;
        rail(`stair-baluster-${side}-${i}-${index}`,
          [x, y, z + offset], [x, capY, z + offset], 0.011);
      }
    }
  }

  function guard(name, x0, z0, x1, z1, firstPost = false) {
    const top = upperY + guardHeight;
    rail(`${name}-top`, [x0, top, z0], [x1, top, z1], 0.023);
    const intervals = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.11);
    for (let i = firstPost ? 0 : 1; i <= intervals; i += 1) {
      const x = x0 + (x1 - x0) * i / intervals;
      const z = z0 + (z1 - z0) * i / intervals;
      rail(`${name}-baluster-${i}`, [x, upperY, z], [x, top, z], 0.011);
    }
  }

  const guardLeft = holeLeft - 0.028;
  const guardRight = holeRight + 0.028;
  const guardFront = holeFront + 0.028;
  guard('landing-guard-left', stairLeft + 0.047, holeBack, guardLeft, holeBack, true);
  guard('opening-guard-left', guardLeft, holeBack, guardLeft, guardFront);
  guard('opening-guard-front', guardLeft, guardFront, guardRight, guardFront);
  guard('opening-guard-right', guardRight, guardFront, guardRight, holeBack);
  guard('landing-guard-right', guardRight, holeBack, stairRight - 0.047, holeBack);
}
