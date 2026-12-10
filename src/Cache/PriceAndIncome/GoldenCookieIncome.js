/** Section: Estimated golden cookie income, so golden cookie upgrades get a PP */

import GetCPSBuffMult from '../CPS/GetCPSBuffMult.js';

/** Upgrades whose only (or main) benefit is more or better golden cookies */
export const GoldenCookieUpgrades = [
  'Lucky day',
  'Serendipity',
  'Get lucky',
  'Golden goose egg',
  'Heavenly luck',
  'Lasting fortune',
  'Decisive fate',
  'Lucky digit',
  'Lucky number',
  'Lucky payout',
  'Green yeast digestives',
  'Dragon fang',
];

const spawnWaitCache = {};

/**
 * Average seconds between golden cookie spawns, matching Game.updateShimmers:
 * after minTime frames, each frame spawns with chance ((time - min) / (max - min)) ^ 5
 * @param   {number}  minFrames   Game.shimmerTypes.golden.minTime
 * @param   {number}  maxFrames   Game.shimmerTypes.golden.maxTime
 * @returns {number}  The expected wait in seconds
 */
export function MeanSpawnSeconds(minFrames, maxFrames, fps = 30) {
  const key = `${minFrames}|${maxFrames}|${fps}`;
  if (spawnWaitCache[key] === undefined) {
    const span = Math.max(1, maxFrames - minFrames);
    let survive = 1;
    let expected = 0;
    let t = minFrames;
    while (survive > 1e-12) {
      t += 1;
      const p = Math.min(1, ((t - minFrames) / span) ** 5);
      expected += survive * p * t;
      survive *= 1 - p;
    }
    spawnWaitCache[key] = expected / fps;
  }
  return spawnWaitCache[key];
}

/** Golden cookie effect-duration multiplier, as in the golden cookie popFunc */
function EffectDurMod() {
  let mod = 1;
  if (Game.Has('Get lucky')) mod *= 2;
  if (Game.Has('Lasting fortune')) mod *= 1.1;
  if (Game.Has('Lucky digit')) mod *= 1.01;
  if (Game.Has('Lucky number')) mod *= 1.01;
  if (Game.Has('Green yeast digestives')) mod *= 1.01;
  if (Game.Has('Lucky payout')) mod *= 1.01;
  mod *= 1 + Game.auraMult('Epoch Manipulator') * 0.05;
  mod *= Game.eff('goldenCookieEffDur');
  if (Game.hasGod) {
    const godLvl = Game.hasGod('decadence');
    if (godLvl === 1) mod *= 1.07;
    else if (godLvl === 2) mod *= 1.05;
    else if (godLvl === 3) mod *= 1.02;
  }
  return mod;
}

/** Golden cookie gain multiplier (applies to Lucky payouts) */
function GainMult() {
  let mult = 1 + Game.auraMult('Ancestral Metamorphosis') * 0.1;
  if (Game.Has('Green yeast digestives')) mult *= 1.01;
  if (Game.Has('Dragon fang')) mult *= 1.03;
  mult *= Game.eff('goldenCookieGain');
  return mult;
}

/**
 * Expected cookies from one (non-wrath) golden cookie, clicked right away.
 * Counts Frenzy, Lucky and Building special. Click frenzy, chain cookies and
 * cookie storms are left at 0 because they depend on how you click, so this is
 * a conservative estimate.
 */
function ValuePerGoldenCookie() {
  const baseCps = Game.cookiesPs / GetCPSBuffMult();
  const dur = EffectDurMod();

  const frenzy = baseCps * 6 * Math.ceil(77 * dur);
  const lucky = GainMult() * Math.min(Game.cookies * 0.15, baseCps * 60 * 15) + 13;

  const bigBuildings = Object.keys(Game.Objects).filter((i) => Game.Objects[i].amount >= 10);
  let buildingSpecial = frenzy; // the game falls back to Frenzy when no building has 10+
  if (bigBuildings.length > 0) {
    const time = Math.ceil(30 * dur);
    buildingSpecial =
      bigBuildings.reduce((sum, i) => sum + (Game.Objects[i].amount / 10) * baseCps * time, 0) /
      bigBuildings.length;
  }

  // Optional entries added to the effect list, each with its chance (see popFunc)
  const options = [
    { chance: Game.cookiesEarned >= 100000 ? 0.03 : 0, values: [0, 0] }, // chain cookie, cookie storm
    { chance: 0.1 * (Game.hasBuff('Dragonflight') ? 0.05 : 1), values: [0] }, // click frenzy
    { chance: Game.BuildingsOwned >= 10 ? 0.25 : 0, values: [buildingSpecial] },
  ];

  // Walk every combination of optional entries being added or not
  const combos = options.reduce(
    (acc, opt) =>
      acc.flatMap((c) => [
        { weight: c.weight * (1 - opt.chance), values: c.values },
        { weight: c.weight * opt.chance, values: [...c.values, ...opt.values] },
      ]),
    [{ weight: 1, values: [frenzy, lucky] }],
  );
  let expected = 0;
  combos.forEach((c) => {
    if (c.weight > 0)
      expected += (c.weight * c.values.reduce((a, b) => a + b, 0)) / c.values.length;
  });
  return expected;
}

/** Expected golden cookie income per second with the game as it is now */
function GoldenCookieIncomePerSecond() {
  const type = Game.shimmerTypes.golden;
  if (!type.spawnConditions()) return 0;
  const { chain } = type;
  type.chain = 0; // ignore an active chain so the estimate doesn't jump
  const me = { wrath: 0 };
  const wait = MeanSpawnSeconds(type.getMinTime(me), type.getMaxTime(me), Game.fps);
  type.chain = chain;
  return ValuePerGoldenCookie() / wait;
}

/**
 * Extra cookies per second, on average, from buying a golden cookie upgrade,
 * assuming every golden cookie is clicked.
 * @param   {string}  upgradeName   Name of the upgrade
 * @returns {number}  The estimated gain in cookies per second (0 if none)
 */
export default function GoldenCookieIncomeGain(upgradeName) {
  const upgrade = Game.Upgrades[upgradeName];
  if (!upgrade || upgrade.bought || !GoldenCookieUpgrades.includes(upgradeName)) return 0;
  const without = GoldenCookieIncomePerSecond();
  upgrade.bought = 1;
  let withIt;
  try {
    withIt = GoldenCookieIncomePerSecond();
  } finally {
    upgrade.bought = 0;
  }
  const gain = withIt - without;
  return Number.isFinite(gain) && gain > 0 ? gain : 0;
}
