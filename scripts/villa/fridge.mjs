import fridge from '../../src/villa/fridge.json' with { type: 'json' }

// All pieces are laid out closed in the same metre coordinates as the cabinetry.
// The exporter moves the door panels, pulls and their internal trays into hinge space.
export function buildFridge(c, finishes) {
  const { box, beam, cylinder, ball, mat, hingedDoor } = c
  const { rounded, walnut, teak, bronze } = finishes
  const finish = (name, color, props = {}) => mat('fridge/' + name, { color, roughness: .46, ...props })
  const enamel = finish('porcelain liner', 0xe3ebea, { emissive: [0.084, 0.11, 0.13] })
  const gasket = finish('perimeter seals', 0x41484a)
  const trim = finish('brushed nickel', 0x95a9ae, { metalness: .48, roughness: .34 })
  const lens = finish('frosted drawer fronts', 0x8dbbc4, { alpha: .59, roughness: .25 })
  const light = finish('cool light diffusers', 0xe8f8fd, { emissive: [.82, .95, 1] })
  const green = finish('green glass', 0x346852, { roughness: .2 })
  const persimmon = finish('tangerine', 0xe68b2c)
  const red = finish('apple', 0xb54531)
  const leaf = finish('leaf', 0x6f943d)
  const cream = finish('cream labels', 0xf8e5bf)
  const blue = finish('blue packaging', 0x467991)
  const x = -5.05
  const front = -8.386
  box('Cabinet back', walnut, x, 1.416, -9.145, .99, 2.51, .08)
  box('Pale rear panel', enamel, x, 1.423, -9.089, .87, 2.327, .038)
  for (const side of [-1, 1]) {
    box('Refrigerator side', walnut, x + side * .47, 1.416, -8.747, .05, 2.51, .722)
    box('Inner wall', enamel, x + side * .43, 1.405, -8.731, .034, 2.368, .68)
    box('Door stop', gasket, x + side * .444, 1.406, front, .019, 2.426, .01)
  }
  for (const y of [.216, 1.4, 2.62]) {
    box('Insulated frame', walnut, x, y, -8.746, .90, y === 1.4 ? .055 : .102, .72)
    box('Liner edge', enamel, x, y, -8.735, .842, y === 1.4 ? .066 : .105, .695)
  }
  for (const y of [1.337, 2.531]) {
    box('Recessed refrigerator light', light, x, y, -9.061, .62, .025, .015)
    for (let j = 0; j < 4; j++) box('Air vent', trim, x, y - .057 - j * .017, -9.061, .34, .008, .012)
  }
  function shelf(y) {
    box('Shelf', enamel, x, y - .01, -8.825, .82, .02, .476)
    box('Satin shelf trim', trim, x, y - .01, -8.586, .824, .022, .014)
  }
  function bottle(bx, y, bz, color, scale = 1) {
    const h = scale
    cylinder('Bottle body', color, bx, y + .078*h, bz, .041*h, .04*h, .156*h, 16)
    cylinder('Shoulders', color, bx, y + .175*h, bz, .018*h, .041*h, .038*h, 16)
    cylinder('Neck', color, bx, y + .22*h, bz, .018*h, .018*h, .054*h, 16)
    cylinder('Screw cap', bronze, bx, y + .249*h, bz, .02*h, .02*h, .018*h, 16)
    cylinder('Paper collar', cream, bx, y + .086*h, bz, .0418*h, .0418*h, .07*h, 16)
    cylinder('Colored label band', color, bx, y + .07*h, bz, .042*h, .042*h, .012*h, 16)
  }
  shelf(2.181)
  shelf(1.875)
  shelf(1.607)
  for (let i = 0; i < 3; i++) {
    bottle(x - .305 + i * .119, 2.181, -8.718, i === 2 ? persimmon : green, 1.11)
    const bx = x + .108 + i * .101
    cylinder('Yogurt pot', enamel, bx, 2.236, -8.69, .044, .035, .11, 14)
    cylinder('Foil lid', i % 2 ? red : blue, bx, 2.294, -8.69, .046, .046, .008, 14)
  }
  for (const [index, bx] of [x-.296, x-.151].entries()) {
    const color = index === 0 ? blue : leaf
    box('Milk carton', cream, bx, 1.971, -8.725, .113, .192, .12)
    box('Carton label', color, bx, 1.949, -8.725, .114, .097, .122)
    for (const side of [-1, 1]) box('Folded carton roof', cream, bx, 2.086, -8.725 + side * .03, .113, .006, .073, side * .602)
    box('Carton seam', color, bx, 2.111, -8.725, .113, .018, .007)
  }
  for (const y of [1.875, 1.981]) {
    rounded('Food container', enamel, x + .207, y + .044, -8.775, .297, .088, .263, .021, .008)
    rounded('Airtight lid', blue, x + .207, y + .095, -8.775, .302, .018, .268, .02, .005)
  }
  for (let i = 0; i < 6; i++) {
    const bx = x - .317 + i * .125
    ball('Fresh fruit', i % 2 ? red : persimmon, bx, 1.663, -8.696, .054, .056, .055)
    ball('Fruit leaf', leaf, bx + .01, 1.72, -8.695, .019, .005, .011)
    ball('Greens', leaf, bx, 1.515, -8.703, .061, .067, .078)
  }
  box('Crisper window', lens, x, 1.505, -8.578, .796, .135, .011)
  box('Crisper grip', trim, x, 1.577, -8.571, .807, .017, .021)
  for (const [i,y] of [.287, .625, .963].entries()) {
    shelf(y)
    for (let j=0; j<3; j++) {
      const bx = x - .241 + j * .241
      const pack = [blue, leaf, persimmon][(i+j)%3]
      rounded('Frozen food carton', pack, bx, y + .086, -8.741, .206, .162, .235, .013, .006)
      box('Frozen food label', cream, bx, y + .091, -8.622, .105, .062, .005)
    }
    box('Freezer window', lens, x, y + .131, -8.567, .802, .265, .018)
    box('Drawer upper edge', enamel, x, y + .273, -8.567, .817, .032, .035)
    box('Pull recess', trim, x, y + .251, -8.551, .244, .015, .014)
  }
  for (const door of fridge.doors) {
    hingedDoor(door.node, [fridge.hingeX, door.center, fridge.hingeZ], () => {
      const y = door.center
      rounded('Teak refrigerator door', teak, x, y, -8.355, fridge.width, door.height, .054, .026, .008)
      box('Magnetic gasket', gasket, x, y, -8.385, .876, door.height - .058, .009)
      rounded('Door liner', enamel, x, y, -8.404, .804, door.height - .133, .031, .015, .006)
      for (const s of [-1,1]) {
        beam('Handle stand', bronze, [-4.714, y + s*.151, -8.33], [-4.714, y + s*.151, -8.274], .011)
        cylinder('Hinge barrel', trim, fridge.hingeX, y + s*(door.height/2-.088), fridge.hingeZ, .014, .014, .085, 12)
      }
      beam('Brass handle', bronze, [-4.714,y-.164,-8.274], [-4.714,y+.164,-8.274], .014, .014, 12)
      for (const offset of [-.405, -.016]) {
        const shelfY = y + offset
        box('Door rack', enamel, x, shelfY, -8.477, .702, .021, .124)
        box('Rack rail', lens, x, shelfY + .061, -8.536, .697, .116, .011)
        for (const s of [-1,1]) box('Rack stop', enamel, x+s*.346, shelfY+.058, -8.476, .014, .117, .114)
        if (door === fridge.doors[0]) {
          for (let j=0; j<4; j++) bottle(x-.205+j*.131, shelfY+.011, -8.472, [green,red,persimmon,green][j], .87)
        }
      }
    })
  }
}
