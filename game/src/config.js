// ARCHIPELAGO POST — Island Hopper
// config.js: every constant, island and mail route in one place.
// World units are metres. x = east, z = north, y = altitude above the sea.
// Headings are degrees clockwise from north, the way a compass reads.

export const VIEW = { width: 1280, height: 720 };

export const PLANE = {
  minSpeedKt: 46,        // throttle fully closed
  maxSpeedKt: 138,       // throttle fully open
  boostKt: 34,           // extra knots while boosting
  stallKt: 54,           // below this the wing stops holding you up
  maxBankDeg: 56,
  climbRate: 13,         // metres per second at full pitch, cruise speed
  ringRadius: 36,        // a ring counts when you pass this close to its centre
  ringScore: 100,
  ringTimeBonus: 4,      // seconds added to par per ring threaded
};

export const KT_TO_MS = 0.514444;
export const M_TO_FT = 3.28084;

// The archipelago. `h` is the summit height; the volcano gets a cone profile
// and a smoking crater, the rest are smooth green domes with sand rims.
export const ISLANDS = [
  { name: 'Home Field', x: 0,     z: -700, r: 520, h: 42 },
  { name: 'Palm Cay',   x: -950,  z: 650,  r: 430, h: 58 },
  { name: 'Turtle Isle',x: 750,   z: 1450, r: 540, h: 72 },
  { name: 'Mount Kora', x: -380,  z: 2750, r: 720, h: 340, volcano: true },
  { name: 'Far Cay',    x: 950,   z: 3350, r: 400, h: 48 },
  { name: 'Post Island',x: 0,     z: 4500, r: 680, h: 36 },
  { name: 'Gull Rock',  x: -1300, z: 1900, r: 260, h: 30 },
  { name: 'Crab Bank',  x: 1350,  z: 2400, r: 300, h: 38 },
  { name: 'West Reef',  x: -1100, z: 3800, r: 340, h: 44 },
  { name: 'East Reef',  x: 1200,  z: 4300, r: 300, h: 30 },
];

// The one runway, on Post Island, pointing north. Every route ends here.
export const RUNWAY = {
  x: 0, z: 4500, headingDeg: 0, length: 720, width: 56, elevation: 20,
};

// Three mail routes. Rings are [x, z, altitude]. Wind is the drift vector in
// knots (where the air pushes you), named by where it blows FROM.
export const ROUTES = [
  {
    id: 1,
    name: 'Route 1 — Morning Run',
    blurb: 'Five easy rings up the chain in a light sea breeze.',
    start: { x: 0, z: -150, alt: 215, headingDeg: 0, speedKt: 92, throttle: 0.62 },
    rings: [
      [0, 550, 205], [-330, 1250, 235], [-90, 2050, 245],
      [180, 2900, 225], [40, 3500, 138],
    ],
    wind: { eastKt: 6, northKt: 0, label: 'W 6 kt' },
    fuel: 100, parSeconds: 150,
  },
  {
    id: 2,
    name: 'Route 2 — Volcano Post',
    blurb: 'Seven rings weaving past Mount Kora. Mind the crosswind.',
    start: { x: -700, z: -100, alt: 230, headingDeg: 15, speedKt: 94, throttle: 0.64 },
    rings: [
      [-500, 600, 220], [150, 1150, 260], [650, 1850, 235],
      [320, 2580, 305], [-260, 3250, 265], [-520, 3600, 210], [0, 3820, 118],
    ],
    wind: { eastKt: 9, northKt: -8, label: 'NW 12 kt' },
    fuel: 92, parSeconds: 185,
  },
  {
    id: 3,
    name: 'Route 3 — Storm Mail',
    blurb: 'Nine low rings, gusting wind, tight fuel. Earn your wings.',
    start: { x: 500, z: -250, alt: 200, headingDeg: -12, speedKt: 96, throttle: 0.66 },
    rings: [
      [350, 420, 185], [-250, 950, 215], [-800, 1500, 195],
      [-150, 2050, 255], [550, 2550, 215], [150, 3100, 285],
      [-520, 3400, 220], [-260, 3750, 160], [0, 3900, 120],
    ],
    wind: { eastKt: -14, northKt: -11, label: 'NE 18 kt gusting' },
    fuel: 86, parSeconds: 215,
  },
];

// Landing judgement: gentle numbers win, wild numbers bend the aeroplane.
export const LANDING = {
  maxSpeedKt: 99,
  bounceSpeedKt: 116,
  maxBankDeg: 20,
  maxHeadingOffDeg: 30,
  maxSink: 7,        // m/s downward at touchdown
  bounceSink: 10.5,
};

export const COLOURS = {
  ink: '#10222e',
  panel: '#16242f',
  panelEdge: '#2c4353',
  amber: '#ffb43a',
  amberSoft: '#ffd27a',
  cream: '#fff6e3',
  postRed: '#d63c2f',
  teal: '#17a2b8',
  good: '#53d769',
  bad: '#ff5147',
};
