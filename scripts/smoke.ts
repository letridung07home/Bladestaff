/* Headless checks for maps, gacha pity, progression, and battle balance. Run: npm test */
import { calculateRewards, bfsPath, createGear, createNewPlayer, gearMainValue, heroStats, idlePending, isWalkable, pullGacha, slotPowerMul } from '../src/game/engine';
import { createBattle, stepBattle } from '../src/game/battle';
import { SKILLS, SKILL_MAP } from '../src/game/skills';
import { MAP_H, MAP_W, REGION_MAP, REGIONS } from '../src/game/world';
import type { GearSlot, HeroClass, PlayerState, Rarity } from '../src/game/types';

let failures = 0;
function check(cond: boolean, msg: string) {
  if (!cond) {
    failures += 1;
    console.error('FAIL:', msg);
  } else {
    console.log('ok  :', msg);
  }
}

// ---------------------------------------------------------------------------
// 1. Static data
// ---------------------------------------------------------------------------

check(SKILLS.length >= 34, `skills defined: ${SKILLS.length}`);
check(new Set(SKILLS.map((s) => s.id)).size === SKILLS.length, 'skill ids unique');
check(SKILLS.every((s) => s.power > 0 && s.cooldown > 0), 'skill power/cooldown positive');
check(SKILL_MAP['slash'] && SKILL_MAP['ragnarok'], 'starter and legendary skills exist');

for (const region of REGIONS) {
  check(region.map.length === MAP_H && region.map.every((r) => r.length === MAP_W), `${region.id}: map is ${MAP_W}x${MAP_H}`);
  const pois: [string, [number, number]][] = [
    ['entry', region.entry],
    ['companion', region.companion.pos],
    ['statue', region.statue],
    ['boss', region.bossPos],
    ...region.treasures.map((p, i) => [`treasure${i}`, p] as [string, [number, number]]),
    ...region.digs.map((p, i) => [`dig${i}`, p] as [string, [number, number]]),
    ...region.spawns.map((s, i) => [`spawn${i}`, s.pos] as [string, [number, number]]),
  ];
  const seen = new Set<string>();
  let allOk = true;
  for (const [name, [x, y]] of pois) {
    const k = `${x},${y}`;
    const ch = region.map[y]?.[x] ?? '#';
    const walk = isWalkable(ch);
    const reach = bfsPath(region, { x: region.entry[0], y: region.entry[1] }, { x, y }) !== null;
    if (!walk || !reach || seen.has(k)) {
      allOk = false;
      console.error('  bad POI', region.id, name, x, y, { ch, walk, reach, dup: seen.has(k) });
    }
    seen.add(k);
  }
  check(allOk, `${region.id}: POIs walkable, unique and reachable`);
  const mobIds = new Set([...region.mobs.map((m) => m.id), region.boss.id]);
  check(region.stages.length === 6 && region.stages[5].isBoss, `${region.id}: 5 stages + boss`);
  check(region.stages.every((st) => st.comp.every((c) => mobIds.has(c.mob))), `${region.id}: stage comps reference real mobs`);
  check(region.stages[5].comp.some((c) => c.mob === region.boss.id), `${region.id}: boss stage contains boss`);
  // BFS blocked by walls is fine; make sure at least 40% of tiles are walkable
  const walkable = region.map.join('').split('').filter(isWalkable).length;
  check(walkable / (MAP_W * MAP_H) > 0.45, `${region.id}: walkable ratio ${(walkable / (MAP_W * MAP_H)).toFixed(2)}`);
}

// ---------------------------------------------------------------------------
// 2. Gacha pity and rates
// ---------------------------------------------------------------------------

{
  let p = createNewPlayer(0);
  p.dawnium = 10_000_000;
  const rarities: Rarity[] = [];
  let dupes = 0;
  let refunded = 0;
  let pulls = 0;
  for (let i = 0; i < 400; i++) {
    const before = p.dawnium;
    const res = pullGacha(p, 10);
    if (!res) {
      check(false, 'gacha pull should not fail with enough Dawnium');
      break;
    }
    const spent = before - res.player.dawnium;
    const refunds = res.results.reduce((a, r) => a + r.refund, 0);
    if (spent + refunds !== 900) {
      check(false, `gacha accounting mismatch: spent ${spent}, refunds ${refunds}`);
      break;
    }
    for (const r of res.results) {
      rarities.push(r.skill.rarity);
      if (!r.isNew) {
        dupes += 1;
        refunded += r.refund;
      }
    }
    p = res.player;
    pulls += 10;
  }
  check(pulls === 4000, `gacha pulled ${pulls} times`);
  let rareGap = 0;
  let epicGap = 0;
  let legGap = 0;
  let maxRare = 0;
  let maxEpic = 0;
  let maxLeg = 0;
  let legs = 0;
  for (const r of rarities) {
    rareGap += 1;
    epicGap += 1;
    legGap += 1;
    if (r !== 'common') {
      maxRare = Math.max(maxRare, rareGap);
      rareGap = 0;
    }
    if (r === 'epic' || r === 'legendary') {
      maxEpic = Math.max(maxEpic, epicGap);
      epicGap = 0;
    }
    if (r === 'legendary') {
      legs += 1;
      maxLeg = Math.max(maxLeg, legGap);
      legGap = 0;
    }
  }
  check(maxRare <= 10, `rare pity holds (max gap ${maxRare})`);
  check(maxEpic <= 30, `epic pity holds (max gap ${maxEpic})`);
  check(maxLeg <= 70, `legendary pity holds (max gap ${maxLeg})`);
  const legRate = legs / pulls;
  check(legRate > 0.008 && legRate < 0.035, `legendary rate incl. pity reasonable: ${(legRate * 100).toFixed(2)}%`);
  check(dupes > 0 && refunded > 0, `dupes refund Dawnium (${dupes} dupes, ${refunded} refunded)`);
  const ownedInPool = SKILLS.filter((s) => s.pool && s.id in p.ownedSkills).length;
  const pool = SKILLS.filter((s) => s.pool).length;
  check(ownedInPool === pool, `4000 pulls complete the pool (${ownedInPool}/${pool})`);
}

// ---------------------------------------------------------------------------
// 3. Stats, gear, idle sanity
// ---------------------------------------------------------------------------

{
  const p = createNewPlayer(1000);
  const base = heroStats(p);
  check(base.hp > 100 && base.atk > 10 && base.power > 100, `fresh hero stats sane: ${JSON.stringify({ hp: base.hp, atk: base.atk, def: base.def, power: base.power })}`);
  const mage = structuredClone(p);
  mage.cls = 'staff';
  const ms = heroStats(mage);
  check(ms.atk > base.atk && base.hp > ms.hp, 'Mage trades HP for ATK vs Warrior');
  const geared = structuredClone(p);
  const w = createGear(geared, 'weapon', 'epic', 10);
  geared.gear.weapon = w;
  check(gearMainValue(w) > 20, `epic weapon at ilvl 10 gives ATK ${gearMainValue(w)}`);
  check(heroStats(geared).atk > base.atk, 'equipping a weapon raises ATK');
  const pending = idlePending(p, 1000 + 3600 * 1000);
  check(pending.gold > 100 && pending.xp > 50, `1h idle pending: ${pending.gold} gold, ${pending.xp} XP, ${pending.dawnium} Dawnium`);
  const capped = idlePending(p, 1000 + 100 * 3600 * 1000);
  check(capped.capped === 12 * 3600, 'idle storage caps at 12h');
  check(slotPowerMul(10) > slotPowerMul(1), 'skill slots scale with level');
}

// ---------------------------------------------------------------------------
// 4. Battle simulations
// ---------------------------------------------------------------------------

function makePlayer(opts: {
  level: number;
  cls: HeroClass;
  party: string[];
  skills: string[];
  slotLevels?: number[];
  gear?: Partial<Record<GearSlot, [Rarity, number]>>;
  statues?: number;
  exploreRegions?: string[];
}): PlayerState {
  const p = createNewPlayer(0);
  p.level = opts.level;
  p.cls = opts.cls;
  p.party = opts.party;
  const unlockLevels = [1, 2, 5, 9];
  p.loadout = [0, 1, 2, 3].map((i) => ({
    skillId: opts.skills[i] ?? null,
    level: opts.slotLevels?.[i] ?? Math.min(20, 1 + Math.floor(opts.level / 2)),
    xp: 0,
  }));
  // grant owned skills
  for (const id of opts.skills) p.ownedSkills[id] = 1;
  for (const c of opts.party) if (!p.companionsUnlocked.includes(c)) p.companionsUnlocked.push(c);
  if (opts.gear) {
    for (const [slot, [rarity, ilvl]] of Object.entries(opts.gear) as [GearSlot, [Rarity, number]][]) {
      p.gear[slot] = createGear(p, slot, rarity, ilvl);
    }
  }
  p.statues = REGIONS.slice(0, opts.statues ?? 0).map((r) => r.id);
  if (opts.exploreRegions) {
    for (const rid of opts.exploreRegions) {
      const r = REGION_MAP[rid];
      const rp = p.regions[rid] ?? { revealed: new Array(MAP_W * MAP_H).fill(false), pos: { x: 0, y: 0 }, collected: {}, bossDefeated: false, spawnsDeadUntil: r.spawns.map(() => 0), kills: 0 };
      rp.revealed = new Array(MAP_W * MAP_H).fill(true);
      p.regions[rid] = rp;
    }
  }
  void unlockLevels;
  return p;
}

function simBattle(p: PlayerState, regionId: string, stageIdx: number, trials: number, timeLimit = 150) {
  const region = REGION_MAP[regionId];
  let wins = 0;
  let winTime = 0;
  let lossTime = 0;
  let alliesLeft = 0;
  for (let t = 0; t < trials; t++) {
    const pClone = structuredClone(p);
    const rewards = calculateRewards(pClone, region, stageIdx);
    const b = createBattle(pClone, region, stageIdx, rewards);
    while (b.status === 'fighting' && b.time < timeLimit) stepBattle(b, 0.05);
    if (b.status === 'won') {
      wins += 1;
      winTime += b.time;
      alliesLeft += b.units.filter((u) => u.team === 'ally' && u.alive).length;
    } else {
      lossTime += b.time;
    }
  }
  return {
    winRate: wins / trials,
    avgWinTime: wins ? winTime / wins : 0,
    avgLossTime: trials - wins ? lossTime / (trials - wins) : 0,
    avgAlliesLeft: wins ? alliesLeft / wins : 0,
  };
}

const TRIALS = 60;
function report(label: string, p: PlayerState, regionId: string, stageIdx: number) {
  const res = simBattle(p, regionId, stageIdx, TRIALS);
  console.log(
    `sim : ${label.padEnd(46)} win ${(res.winRate * 100).toFixed(0).padStart(3)}%  tWin ${res.avgWinTime.toFixed(1).padStart(5)}s  tLoss ${res.avgLossTime.toFixed(1).padStart(5)}s  alliesLeft ${res.avgAlliesLeft.toFixed(1)}`,
  );
  return res;
}

console.log('\n--- Balance simulations ---');

// A. Fresh account, Verdantglade
const fresh = createNewPlayer(0);
const freshR = report('Lv1 sword, slash | verdant stage 1', fresh, 'verdantglade', 0);
check(freshR.winRate >= 0.85, 'fresh hero reliably clears Verdantglade stage 1');

const lvl2 = makePlayer({ level: 2, cls: 'sword', party: ['aria', 'lyra'], skills: ['slash', 'cleave'] });
report('Lv2 sword, slash+cleave | verdant stage 1', lvl2, 'verdantglade', 0);
report('Lv2 sword, slash+cleave | verdant stage 2', lvl2, 'verdantglade', 1);
report('Lv2 sword, slash+cleave | verdant stage 3', lvl2, 'verdantglade', 2);

const lvl4 = makePlayer({ level: 4, cls: 'sword', party: ['aria', 'lyra'], skills: ['slash', 'cleave', 'mend'], gear: { weapon: ['common', 4], armor: ['common', 4], helm: ['common', 4] } });
report('Lv4 sword, starter+cleave+mend | verdant st4', lvl4, 'verdantglade', 3);
report('Lv4 sword, starter+cleave+mend | verdant st5', lvl4, 'verdantglade', 4);
report('Lv4 sword, starter+cleave+mend | verdant BOSS', lvl4, 'verdantglade', 5);

const lvl6sword = makePlayer({
  level: 6, cls: 'sword', party: ['aria', 'sylph'], skills: ['slash', 'whirlwind', 'mend', 'guard_stance'],
  gear: { weapon: ['rare', 6], armor: ['rare', 6], helm: ['rare', 6], boots: ['rare', 6] }, statues: 1, exploreRegions: ['verdantglade'],
});
report('Lv6 sword, rare gear, verdant clear | verdant BOSS', lvl6sword, 'verdantglade', 5);
report('Lv6 sword, rare gear, verdant clear | cinder stage 1', lvl6sword, 'cinder', 0);
report('Lv6 sword, rare gear, verdant clear | cinder stage 3', lvl6sword, 'cinder', 2);
report('Lv6 sword, rare gear, verdant clear | cinder BOSS', lvl6sword, 'cinder', 5);

const lvl9 = makePlayer({
  level: 9, cls: 'sword', party: ['garrick', 'aria'], skills: ['slash', 'whirlwind', 'mend', 'guard_stance'],
  gear: { weapon: ['rare', 9], armor: ['rare', 9], helm: ['rare', 9], boots: ['rare', 9] }, statues: 1, exploreRegions: ['verdantglade', 'cinder'],
});
report('Lv9 sword, rare gear, 4 skills | cinder BOSS', lvl9, 'cinder', 5);

const lvl10 = makePlayer({
  level: 10, cls: 'staff', party: ['garrick', 'lyra'], skills: ['spirit_bolt', 'fireball', 'healing_bloom', 'ice_lance'],
  gear: { weapon: ['epic', 10], armor: ['epic', 10], helm: ['rare', 10], boots: ['rare', 10], offhand: ['rare', 10] }, statues: 2, exploreRegions: ['verdantglade', 'cinder'],
});
report('Lv10 mage, cinder clear | cinder stage 5', lvl10, 'cinder', 4);
report('Lv10 mage, cinder clear | cinder BOSS', lvl10, 'cinder', 5);
report('Lv10 mage, cinder clear | aqualis stage 1', lvl10, 'aqualis', 0);
report('Lv10 mage, cinder clear | aqualis stage 3', lvl10, 'aqualis', 2);

const lvl13 = makePlayer({
  level: 13, cls: 'staff', party: ['garrick', 'mizuki'], skills: ['fireball', 'meteor', 'healing_bloom', 'chain_lightning'],
  gear: { weapon: ['epic', 13], armor: ['epic', 13], helm: ['epic', 13], boots: ['epic', 13], offhand: ['epic', 13] }, statues: 3, exploreRegions: ['verdantglade', 'cinder', 'aqualis'],
});
report('Lv13 mage, aqualis clear | aqualis stage 5', lvl13, 'aqualis', 4);
report('Lv13 mage, aqualis clear | aqualis BOSS', lvl13, 'aqualis', 5);
report('Lv13 mage, aqualis clear | loong stage 1', lvl13, 'loong', 0);

const lvl15 = makePlayer({
  level: 15, cls: 'sword', party: ['garrick', 'mizuki'], skills: ['whirlwind', 'crimson_nova', 'mend', 'guard_stance'],
  gear: { weapon: ['epic', 15], armor: ['epic', 15], helm: ['epic', 15], boots: ['epic', 15], offhand: ['epic', 15] }, statues: 2, exploreRegions: ['verdantglade', 'cinder', 'aqualis'],
});
report('Lv15 sword, epic gear | aqualis stage 5', lvl15, 'aqualis', 4);
report('Lv15 sword, epic gear | aqualis BOSS', lvl15, 'aqualis', 5);

const lvl19 = makePlayer({
  level: 19, cls: 'sword', party: ['garrick', 'long'], skills: ['ragnarok', 'eclipse_fang', 'crimson_nova', 'mend'],
  gear: { weapon: ['legendary', 19], armor: ['epic', 19], helm: ['epic', 19], boots: ['epic', 19], offhand: ['epic', 19] }, statues: 4, exploreRegions: ['verdantglade', 'cinder', 'aqualis', 'loong'],
});
report('Lv19 warrior, aqualis clear | loong stage 3', lvl19, 'loong', 2);
report('Lv19 warrior, aqualis clear | loong stage 5', lvl19, 'loong', 4);
report('Lv19 warrior, aqualis clear | loong BOSS', lvl19, 'loong', 5);

const lvl24 = makePlayer({
  level: 24, cls: 'staff', party: ['long', 'garrick'], skills: ['astral_requiem', 'meteor', 'healing_bloom', 'void_lance'],
  gear: { weapon: ['legendary', 24], armor: ['legendary', 24], helm: ['legendary', 24], boots: ['epic', 24], offhand: ['legendary', 24] }, statues: 4, exploreRegions: ['verdantglade', 'cinder', 'aqualis', 'loong'],
});
report('Lv24 mage, full legendary | loong BOSS', lvl24, 'loong', 5);

// ---------------------------------------------------------------------------

console.log(`\n${failures === 0 ? 'ALL CHECKS PASSED' : failures + ' CHECK(S) FAILED'}`);
process.exit(failures === 0 ? 0 : 1);
