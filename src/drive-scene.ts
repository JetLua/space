import {
  CubeGeometry,
  DirectionalLight,
  FlatMaterial,
  Geometry3D,
  Material3D,
  Mesh3D,
  SphereGeometry,
  TorusGeometry,
  View3D,
  srgbToLinear,
  type BaseMaterial3D,
} from '@pixi/3d';
import { Application } from 'pixi.js';

export type Lane = 0 | 1;

export interface DriveNote {
  time: number;
  lane: Lane;
  state: 'pending' | 'hit' | 'miss';
}

const LANES = [
  { x: -0.94, body: 0x10695f, cap: 0x44dbc0, light: 0xb2fff0 },
  { x: 0.94, body: 0x915020, cap: 0xffa341, light: 0xffe0a1 },
] as const;
const PREVIEW_TIME = 1.65;
const JUDGE_Z = 0;
const FRONT_Z = 1.24;
const FAR_Z = -37;
const NOTE_SPEED = 11;
const NOTE_EXIT_SPEED = 5;
const BALL_RADIUS = 0.235;
const BALL_Y = BALL_RADIUS + 0.086;
const PARK_Z = 0.63;
const MISS_COLOR = 0xf69283;
const clamp01 = (value: number) => Math.max(0, Math.min(1, value));
const smoothstep = (value: number) => value * value * (3 - 2 * value);

function makeDeck() {
  // Paint the rails and lane beds into one surface so they share the same far fade.
  const paint = [
    [-1.86, 0x101821], [-1.83, 0x577277], [-1.80, 0x16262d],
    [-1.75, 0x2d9785], [-1.71, 0x1c4a46], [-1.63, 0x14272e],
    [-0.22, 0x101e27], [-0.15, 0x15453f], [-0.11, 0x40a18d],
    [-0.08, 0x172a32], [0, 0x0e171f], [0.08, 0x2d2726],
    [0.11, 0xb47742], [0.15, 0x513627], [0.22, 0x221e21],
    [1.63, 0x302421], [1.71, 0x513b2b], [1.75, 0xba7943],
    [1.80, 0x382c2a], [1.83, 0x796759], [1.86, 0x151a21],
  ] as const;
  const rows = [[FAR_Z, 0], [-28, 0.48], [-19, 0.86], [-10, 0.98], [FRONT_Z, 1]] as const;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  for (const [z, opacity] of rows) {
    for (const [x, hex] of paint) {
      positions.push(x, 0, z);
      colors.push(
        srgbToLinear((hex >> 16) / 255),
        srgbToLinear(((hex >> 8) & 255) / 255),
        srgbToLinear((hex & 255) / 255),
        opacity * 0.74,
      );
    }
  }
  for (let row = 0; row < rows.length - 1; row++) {
    for (let column = 0; column < paint.length - 1; column++) {
      const a = row * paint.length + column;
      const b = a + paint.length;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  return new Geometry3D({
    positions: new Float32Array(positions),
    colors: new Float32Array(colors),
    indices: new Uint16Array(indices),
  });
}

function makeShadow() {
  const positions = [0, 0, 0];
  const colors = [0, 0, 0, 0.8];
  const indices: number[] = [];
  const segments = 32;
  for (let i = 0; i < segments; i++) {
    const angle = i / segments * Math.PI * 2;
    positions.push(Math.cos(angle), 0, Math.sin(angle));
    colors.push(0, 0, 0, 0);
    indices.push(0, (i + 1) % segments + 1, i + 1);
  }
  return new Geometry3D({
    positions: new Float32Array(positions),
    colors: new Float32Array(colors),
    indices: new Uint16Array(indices),
  });
}

export async function createDriveScene(host: HTMLElement, notes: DriveNote[]): Promise<{
  render(time: number): void;
  tap(lane: Lane, hit: boolean, time: number): void;
  reset(): void;
}> {
  const app = new Application();
  const resolution = () => Math.min(window.devicePixelRatio || 1, 2);
  await app.init({
    preference: 'webgl',
    width: Math.max(1, host.clientWidth),
    height: Math.max(1, host.clientHeight),
    resolution: resolution(),
    autoDensity: true,
    backgroundAlpha: 0,
    antialias: true,
    autoStart: false,
    eventFeatures: { click: false, move: false, globalMove: false, wheel: false },
  });

  app.stage.eventMode = 'none';
  Object.assign(app.canvas.style, {
    position: 'absolute', inset: '0', display: 'block', pointerEvents: 'none',
  });

  const view = new View3D({
    autoResize: true,
    eventMode: 'none',
    background: null,
    environment: { skyColor: 0xd8edff, groundColor: 0x827789, intensity: 0.78 },
  });
  app.stage.addChild(view);
  view.camera.usePerspective(48, 0.25, 70);
  // The forward-facing road footage places the horizon below the centre of the portrait.
  view.camera.position.set(0, 1.6, 8.9);
  view.camera.lookAt({ x: 0, y: 3.42, z: -10.1 });

  const key = new DirectionalLight({ color: 0xffefd8, intensity: 3.8, position: { x: -4, y: 6, z: 5 } });
  key.lookAt({ x: 0, y: 0, z: 0 });
  const rim = new DirectionalLight({ color: 0xc3e8ff, intensity: 2.6, position: { x: 5, y: 3, z: -4 } });
  rim.lookAt({ x: 0, y: 0, z: 0 });
  view.root.addChild(key, rim);

  const cube = new CubeGeometry();
  const ringGeometry = new TorusGeometry({ radius: 1, tube: 0.041, radialSegments: 6, tubularSegments: 40 });
  const mesh = (geometry: Geometry3D, material: BaseMaterial3D, x: number, y: number, z: number) => new Mesh3D({
    parent: view.root, geometry, material, position: { x, y, z }, castShadow: false, receiveShadow: false,
  });
  const box = (material: BaseMaterial3D, x: number, y: number, z: number, w: number, h: number, d: number) => {
    const node = mesh(cube, material, x, y, z);
    node.scale.set(w, h, d);
    return node;
  };

  mesh(makeDeck(), new FlatMaterial({ vertexColors: true, alphaMode: 'blend' }), 0, 0, 0);
  const housing = new Material3D({ baseColor: 0x101720, roughness: 0.58, metallic: 0.22 });
  box(housing, 0, -0.074, FRONT_Z - 0.075, 3.72, 0.144, 0.15);
  const markerInset = new FlatMaterial({ baseColor: 0x101c25 });
  const laneVisuals = LANES.map(({ x, body, cap, light }) => {
    const bodyMaterial = new Material3D({ baseColor: body, roughness: 0.45, metallic: 0.16 });
    const capMaterial = new FlatMaterial({ baseColor: cap });
    const lightMaterial = new FlatMaterial({ baseColor: light });
    box(housing, x, 0.014, JUDGE_Z, 1.69, 0.104, 0.5);
    box(capMaterial, x, 0.063, JUDGE_Z, 1.58, 0.031, 0.4);
    box(markerInset, x, 0.078, JUDGE_Z, 1.46, 0.017, 0.294);
    box(lightMaterial, x, 0.087, JUDGE_Z, 1.35, 0.016, 0.075);

    const flashMaterial = new FlatMaterial({ baseColor: light, alphaMode: 'blend' });
    const flash = box(flashMaterial, x, 0.096, JUDGE_Z, 1.56, 0.015, 0.395);
    const ringMaterial = new FlatMaterial({ baseColor: light, alphaMode: 'blend' });
    const ring = mesh(ringGeometry, ringMaterial, x, 0.125, JUDGE_Z);
    return { bodyMaterial, capMaterial, lightMaterial, flash, flashMaterial, ring, ringMaterial, at: -Infinity, hit: false };
  });

  const shadowMaterial = new FlatMaterial({ vertexColors: true, alphaMode: 'blend' });
  const shadow = mesh(makeShadow(), shadowMaterial, 0, 0.104, PARK_Z);
  const ball = mesh(
    new SphereGeometry({ radius: BALL_RADIUS, widthSegments: 40, heightSegments: 24 }),
    new Material3D({
      baseColor: 0xf4dfc5, roughness: 0.26, metallic: 0.27,
      clearcoat: { factor: 1, roughness: 0.12 },
      iridescence: { factor: 0.38, thicknessMinimum: 180, thicknessMaximum: 260 },
    }),
    0, BALL_Y, PARK_Z,
  );

  const tiles: Array<{ body: Mesh3D; cap: Mesh3D; glint: Mesh3D; lane: Lane }> = [];
  let lastTime = PREVIEW_TIME;
  let jumpAt = -Infinity;
  let jumpDuration = 0.3;
  let jumpHeight = 0;
  let fromX = 0;
  let fromY = BALL_Y;
  let fromZ = PARK_Z;
  let toX = 0;
  let toZ = PARK_Z;

  function clearFeedback() {
    jumpAt = -Infinity;
    toX = 0;
    toZ = PARK_Z;
    for (const lane of laneVisuals) lane.at = -Infinity;
  }

  function positionBall(time: number) {
    const progress = clamp01((time - jumpAt) / jumpDuration);
    const across = smoothstep(progress);
    const lift = 4 * progress * (1 - progress) * jumpHeight;
    ball.position.set(
      fromX + (toX - fromX) * across,
      fromY + (BALL_Y - fromY) * progress + lift,
      fromZ + (toZ - fromZ) * across,
    );
  }

  function render(time: number) {
    if (time < lastTime - 0.05) clearFeedback();
    lastTime = time;
    positionBall(time);
    const elevation = ball.position.y - BALL_Y;
    const spread = 0.36 + elevation * 0.2;
    shadow.position.set(ball.position.x, 0.104, ball.position.z);
    shadow.scale.set(spread, 1, spread * 0.81);
    shadowMaterial.alpha = 0.8 - clamp01(elevation) * 0.6;

    for (const lane of laneVisuals) {
      const age = time - lane.at;
      const duration = lane.hit ? 0.46 : 0.24;
      const active = age >= 0 && age < duration;
      lane.flash.visible = lane.ring.visible = active;
      if (!active) continue;
      const progress = age / duration;
      const remaining = 1 - progress;
      lane.flashMaterial.alpha = remaining * remaining * (lane.hit ? 0.82 : 0.47);
      lane.ringMaterial.alpha = remaining * (lane.hit ? 0.92 : 0.56);
      const radius = 0.24 + (1 - remaining * remaining) * (lane.hit ? 0.66 : 0.32);
      lane.ring.scale.set(radius, 0.45, radius);
    }

    let used = 0;
    for (const note of notes) {
      // Keep late taps readable by slowing the tile over the short runout past the line.
      const age = time - note.time;
      const z = JUDGE_Z + age * (age <= 0 ? NOTE_SPEED : NOTE_EXIT_SPEED);
      if (note.state !== 'pending' || z < FAR_Z || z > FRONT_Z - 0.18) continue;

      const lane = laneVisuals[note.lane];
      const x = LANES[note.lane].x;
      let tile = tiles[used];
      if (!tile) {
        tile = {
          body: mesh(cube, lane.bodyMaterial, x, 0, z),
          cap: mesh(cube, lane.capMaterial, x, 0, z),
          glint: mesh(cube, lane.lightMaterial, x, 0, z),
          lane: note.lane,
        };
        tiles.push(tile);
      } else if (tile.lane !== note.lane) {
        tile.body.material = lane.bodyMaterial;
        tile.cap.material = lane.capMaterial;
        tile.glint.material = lane.lightMaterial;
        tile.lane = note.lane;
      }

      const scale = smoothstep(clamp01((z - FAR_Z) / 10));
      tile.body.visible = tile.cap.visible = tile.glint.visible = scale > 0;
      tile.body.position.set(x, 0.075, z);
      tile.body.scale.set(1.44 * scale, 0.15, 0.31 * scale);
      tile.cap.position.set(x, 0.154, z);
      tile.cap.scale.set(1.37 * scale, 0.038, 0.267 * scale);
      tile.glint.position.set(x, 0.175, z - 0.084 * scale);
      tile.glint.scale.set(1.20 * scale, 0.014, 0.034 * scale);
      used++;
    }
    for (let i = used; i < tiles.length; i++) {
      const { body, cap, glint } = tiles[i];
      body.visible = cap.visible = glint.visible = false;
    }
    app.render();
  }

  function tap(lane: Lane, hit: boolean, time: number) {
    if (time < lastTime - 0.05) {
      clearFeedback();
      lastTime = time;
    }
    positionBall(time);
    fromX = ball.position.x;
    fromY = ball.position.y;
    fromZ = ball.position.z;
    toX = LANES[lane].x;
    toZ = JUDGE_Z;
    jumpAt = time;
    jumpDuration = hit ? 0.28 : 0.22;
    jumpHeight = Math.max(0.10, (hit ? 0.58 : 0.34) - 0.7 * (fromY - BALL_Y));

    const feedback = laneVisuals[lane];
    feedback.at = time;
    feedback.hit = hit;
    feedback.flashMaterial.baseColor = feedback.ringMaterial.baseColor = hit ? LANES[lane].light : MISS_COLOR;
  }

  function reset() {
    clearFeedback();
    lastTime = 0;
    render(0);
  }

  host.appendChild(app.canvas);
  const observer = new ResizeObserver(() => {
    const width = host.clientWidth;
    const height = host.clientHeight;
    const dpr = resolution();
    if (!width || !height || (width === app.screen.width && height === app.screen.height && dpr === app.renderer.resolution)) return;
    app.renderer.resize(width, height, dpr);
    render(lastTime);
  });
  observer.observe(host);
  render(PREVIEW_TIME);
  return { render, tap, reset };
}
