/* Headless checks for maps, gacha pity, progression, and battle balance. Run: npm test */
import {
  PASSIVE_SLOT_UNLOCK,
  calculateRewards,
  bfsPath,
  createGear,
  createNewPlayer,
  currentJob,
  eligibleJobs,
  equippedPassives,
  gearMainValue,
  heroStats,
  idlePending,
  isWalkable,
  jobForClass,
  jobStatus,
  jobTier,
  jobsUnlockedByLevel,
  loadSave,
  normalizeCastOrder,
  normalizePassives,
  normalizePlayer,
  normalizeUnlockedJobs,
  passiveAvailable,
  passiveTotals,
  pullGacha,
  slotPowerMul,
  unlockEligibleJobs,
  unlockJobFor,
  writeSave,
} from '../src/game/engine';
import { createBattle, nextAutoCastSlot, stepBattle } from '../src/game/battle';
import {
  ELEMENTS,
  GACHA_POOL,
  GACHA_RATES,
  JOBS,
  JOB_MAP,
  PASSIVES,
  PASSIVE_MAP,
  PASSIVE_STATS,
  PITY,
  SKILLS,
  SKILL_MAP,
  getJob,
  getPassive,
  jobSkills,
  passiveStatValue,
} from '../src/game/skills';
import { actions, getGameState } from '../src/game/store';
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

check(SKILLS.length >= 80, `skills defined: ${SKILLS.length}`);
check(GACHA_POOL.length >= 80, `gacha skill pool: ${GACHA_POOL.length} skills`);
check(new Set(SKILLS.map((s) => s.id)).size === SKILLS.length, 'skill ids unique');
check(new Set(SKILLS.map((s) => s.name)).size === SKILLS.length && SKILLS.every((s) => s.name.trim().length > 0), 'skill names unique and non-empty');
check(SKILLS.every((s) => s.power > 0 && s.cooldown > 0), 'skill power/cooldown positive');
check(SKILLS.every((s) => (s.class === 'sword' || s.class === 'staff') && s.desc.trim().length > 0), 'every skill has a class and description');
check(SKILLS.every((s) => (['common', 'rare', 'epic', 'legendary'] as string[]).includes(s.rarity)), 'skill rarities valid');
check(
  SKILLS.every((s) => (['single', 'aoe', 'all', 'chain'] as string[]).includes(s.targeting) && (['attack', 'heal', 'shield', 'buff'] as string[]).includes(s.type)),
  'skill type and targeting valid',
);
check(SKILL_MAP['slash'] && SKILL_MAP['ragnarok'], 'starter and legendary skills exist');
for (const cls of ['sword', 'staff'] as const) {
  for (const el of ELEMENTS) {
    check(
      SKILLS.some((s) => s.class === cls && s.element === el) && GACHA_POOL.some((s) => s.class === cls && s.element === el),
      `${cls} has ${el} skills in the pool`,
    );
  }
}

// Pity rates and thresholds must stay as they were.
check(
  GACHA_RATES.legendary === 0.01 && GACHA_RATES.epic === 0.08 && GACHA_RATES.rare === 0.22 && GACHA_RATES.common === 0.69,
  'gacha base rates unchanged (Legendary 1%, Epic 8%, Rare 22%, Common 69%)',
);
check(PITY.rare === 10 && PITY.epic === 30 && PITY.legendary === 70, 'pity thresholds unchanged (10 / 30 / 70)');

// Advanced jobs: 2 tiers per base class, 4 jobs, each with a passive and 6+ skills.
check(JOBS.length === 4, `advanced jobs defined: ${JOBS.length}`);
check(new Set(JOBS.map((j) => j.id)).size === JOBS.length && new Set(JOBS.map((j) => j.name)).size === JOBS.length, 'job ids and names unique');
for (const cls of ['sword', 'staff'] as const) {
  const classJobs = JOBS.filter((j) => j.baseClass === cls).sort((a, b) => a.tier - b.tier);
  check(classJobs.length === 2 && classJobs[0].tier === 2 && classJobs[1].tier === 3, `${cls}: 2 advanced job tiers (Tier 2 and Tier 3)`);
  check(classJobs[0].unlockLevel < classJobs[1].unlockLevel, `${cls}: Tier 3 gate is higher than Tier 2`);
  check(!classJobs[0].requires && classJobs[1].requires === classJobs[0].id, `${cls}: Tier 3 follows its Tier 2 job`);
}
const jobSkillIds = JOBS.flatMap((j) => j.skillIds);
check(new Set(jobSkillIds).size === jobSkillIds.length, 'job skills belong to one job each');
check(JOBS.every((j) => j.skillIds.length >= 6), 'every job grants at least 6 skills');
check(
  JOBS.every((j) => {
    const passive = getPassive(j.passiveId);
    const skills = jobSkills(j);
    return (
      !!passive &&
      passive.job === j.id &&
      Object.keys(passive.stats).length > 0 &&
      skills.length === j.skillIds.length &&
      skills.every((sk) => sk.job === j.id && sk.class === j.baseClass && sk.pool)
    );
  }),
  'every job has its own passive and 6 matching pool skills',
);
check(JOBS.every((j) => JOB_MAP[j.id] === j && getJob(j.id) === j && getJob('constructor') === undefined), 'job lookup is safe');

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
  for (let i = 0; i < 1000; i++) {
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
  check(pulls === 10000, `gacha pulled ${pulls} times`);
  check(p.unlockedJobs.length === 0, 'Lv 1 hero unlocks no job from pulls');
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
  check(ownedInPool === pool, `10000 pulls complete the pool (${ownedInPool}/${pool})`);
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
// 4. Passive slots
// ---------------------------------------------------------------------------

{
  check(PASSIVES.length >= 14, `passives defined: ${PASSIVES.length}`);
  check(new Set(PASSIVES.map((pp) => pp.id)).size === PASSIVES.length, 'passive ids unique');
  check(
    PASSIVES.every((pp) => Object.keys(pp.stats).length > 0 && Object.values(pp.stats).every((v) => !!v && v.base > 0 && v.perLevel >= 0)),
    'every passive gives at least one positive stat that scales with level',
  );
  check(
    PASSIVES.every((pp) => Object.keys(pp.stats).every((k) => (PASSIVE_STATS as string[]).includes(k))),
    'passive stats use only ATK, HP, DEF, crit and cooldown',
  );
  check(PASSIVE_STATS.every((stat) => PASSIVES.some((pp) => !!pp.stats[stat])), 'all five passive stats are covered');
  check(PASSIVE_SLOT_UNLOCK.join(',') === '1,3,6,10', 'passive slots unlock at Lv 1, 3, 6 and 10');
  check(normalizeCastOrder([3, 2, 1, 0]).join(',') === '3,2,1,0', 'normalizeCastOrder keeps a valid order');

  const withFour = (level: number) => {
    const p = makePlayer({ level, cls: 'sword', party: [], skills: [] });
    p.passives = ['keen_edge', 'oakheart', 'stoneskin_oath', 'quick_breath'];
    return p;
  };
  const lv2 = passiveTotals(withFour(2));
  check(lv2.atk > 0 && lv2.hp === 0 && lv2.def === 0 && lv2.cooldown === 0, 'Lv 2: only passive slot 1 is active');
  const lv3 = passiveTotals(withFour(3));
  check(lv3.atk > 0 && lv3.hp > 0 && lv3.def === 0 && lv3.cooldown === 0, 'Lv 3: passive slots 1-2 are active');
  const lv6 = passiveTotals(withFour(6));
  check(lv6.atk > 0 && lv6.hp > 0 && lv6.def > 0 && lv6.cooldown === 0, 'Lv 6: passive slots 1-3 are active');
  const lv10 = passiveTotals(withFour(10));
  check(lv10.atk > 0 && lv10.hp > 0 && lv10.def > 0 && lv10.cooldown > 0, 'Lv 10: all 4 passive slots are active');

  const bare = makePlayer({ level: 12, cls: 'staff', party: ['aria'], skills: [] });
  const loadedP = structuredClone(bare);
  loadedP.passives = ['keen_edge', 'oakheart', 'stoneskin_oath', 'clockwork_mind'];
  const sb = heroStats(bare);
  const sl = heroStats(loadedP);
  check(sl.atk > sb.atk, `ATK passive raises hero ATK (${sb.atk} -> ${sl.atk})`);
  check(sl.hp > sb.hp, `HP passive raises hero HP (${sb.hp} -> ${sl.hp})`);
  check(sl.def > sb.def, `DEF passive raises hero DEF (${sb.def} -> ${sl.def})`);
  check(sl.cooldownPct > 0 && sb.cooldownPct === 0, `cooldown passive gives cooldown reduction (${sl.cooldownPct})`);
  const keen = structuredClone(bare);
  keen.passives = ['hawk_eye', null, null, null];
  check(heroStats(keen).crit > sb.crit, `crit passive raises hero crit (${sb.crit} -> ${heroStats(keen).crit})`);
  check(sl.power > sb.power, 'passives raise hero power');
  check(
    passiveStatValue(PASSIVE_MAP['keen_edge'], 'atk', 10) > passiveStatValue(PASSIVE_MAP['keen_edge'], 'atk', 1),
    'passive values grow with hero level',
  );

  const dup = structuredClone(bare);
  dup.passives = ['keen_edge', 'keen_edge', 'ghost', null];
  normalizePlayer(dup);
  check(
    JSON.stringify(dup.passives) === JSON.stringify(['keen_edge', null, null, null]),
    'normalizePlayer drops duplicate and unknown passives',
  );
  const proto = structuredClone(bare);
  proto.passives = ['constructor', 'toString', '__proto__', 'hasOwnProperty'];
  normalizePlayer(proto);
  check(JSON.stringify(proto.passives) === '[null,null,null,null]', 'normalizePlayer rejects prototype-key passive ids');
  check(getPassive('constructor') === undefined && getPassive('keen_edge')?.id === 'keen_edge', 'getPassive rejects prototype keys');
  check(
    JSON.stringify(normalizePassives(['constructor', 'keen_edge'])) === '[null,"keen_edge",null,null]',
    'normalizePassives keeps only real passive ids in their slots',
  );
  const lockedPassive = structuredClone(bare);
  lockedPassive.level = 2;
  lockedPassive.passives = ['keen_edge', 'oakheart', null, null];
  normalizePlayer(lockedPassive);
  check(JSON.stringify(lockedPassive.passives) === '["keen_edge",null,null,null]', 'normalizePlayer clears passives in locked slots');

  // Old saves have no passives or castOrder fields. They must still load.
  const legacy = structuredClone(bare) as Partial<PlayerState>;
  delete legacy.passives;
  delete legacy.castOrder;
  const mem: Record<string, string> = {};
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => (k in mem ? mem[k] : null),
    setItem: (k: string, v: string) => {
      mem[k] = v;
    },
    removeItem: (k: string) => {
      delete mem[k];
    },
  };
  writeSave(legacy as PlayerState, 1234);
  const loadedSave = loadSave();
  delete (globalThis as { localStorage?: unknown }).localStorage;
  check(!!loadedSave, 'old save without passives/castOrder still loads');
  check(!!loadedSave && JSON.stringify(loadedSave.player.passives) === '[null,null,null,null]', 'old save loads with 4 empty passive slots');
  check(!!loadedSave && JSON.stringify(loadedSave.player.castOrder) === '[0,1,2,3]', 'old save loads with cast order 1-2-3-4');
  check(!!loadedSave && JSON.stringify(loadedSave.player.unlockedJobs) === '[]', 'old save loads with no unlocked jobs');
  check(!!loadedSave && loadedSave.player.level === bare.level && loadedSave.savedAt === 1234, 'old save keeps its other fields');

  // Store actions for passive slots.
  actions.newGame();
  const fresh0 = getGameState().player!;
  check(JSON.stringify(fresh0.passives) === '[null,null,null,null]', 'new player starts with empty passive slots');
  check(JSON.stringify(fresh0.castOrder) === '[0,1,2,3]', 'new player starts with cast order 1-2-3-4');
  check(JSON.stringify(fresh0.unlockedJobs) === '[]', 'new player starts with no advanced jobs');
  actions.equipPassive(1, 'keen_edge');
  check(getGameState().player!.passives[1] === null, 'equipPassive refuses a locked slot (slot 2 opens at Lv 3)');
  actions.equipPassive(0, 'keen_edge');
  check(getGameState().player!.passives[0] === 'keen_edge', 'equipPassive equips slot 1');
  actions.equipPassive(0, 'oakheart');
  check(getGameState().player!.passives[0] === 'oakheart', 'equipPassive swaps the passive in a slot');
  actions.equipPassive(0, 'not_a_passive');
  check(getGameState().player!.passives[0] === 'oakheart', 'equipPassive ignores unknown passives');
  actions.equipPassive(0, 'toString');
  check(getGameState().player!.passives[0] === 'oakheart', 'equipPassive rejects prototype-key ids');
  actions.equipPassive(0, null);
  check(getGameState().player!.passives[0] === null, 'equipPassive clears a slot with null');
  actions.equipPassive(0, 'keen_edge');
  // Claim 12h of idle XP so the store player opens all four passive slots.
  const realNow = Date.now;
  Date.now = () => realNow() + 12 * 3600 * 1000;
  try {
    actions.claimIdle(true);
  } finally {
    Date.now = realNow;
  }
  const leveled = getGameState().player!;
  check(leveled.level >= 10, `idle XP levels the store player to Lv ${leveled.level} (all passive slots open)`);
  actions.equipPassive(1, 'keen_edge');
  check(
    getGameState().player!.passives[0] === null && getGameState().player!.passives[1] === 'keen_edge',
    'equipPassive moves a passive that already sits in another slot',
  );
  check(
    heroStats(getGameState().player!).atk > heroStats({ ...leveled, passives: [null, null, null, null] }).atk,
    'moved passive still applies in hero stats',
  );
}

// ---------------------------------------------------------------------------
// 5. Cast order queue
// ---------------------------------------------------------------------------

{
  const staffSkills = ['rally_cry', 'ember', 'frost_shard', 'gale_whisper'];

  function castTest(
    order: number[],
    cds: number[],
    ticks: number,
    passives: (string | null)[] = [null, null, null, null],
    skills: string[] = staffSkills,
  ) {
    const p = makePlayer({ level: 10, cls: 'staff', party: [], skills, slotLevels: [1, 1, 1, 1] });
    p.castOrder = order;
    p.passives = passives;
    const b = createBattle(p, REGION_MAP['verdantglade'], 0, null);
    const hero = b.units.find((u) => u.hero)!;
    const enemies = b.units.filter((u) => u.team === 'enemy');
    // Hold every enemy still at long range, with one sturdy target 4 tiles from the hero.
    for (const e of enemies) {
      e.x = 7;
      e.y = 2;
      e.hp = 99999;
      e.maxHp = 99999;
      e.atk = 0;
      e.stun = 99;
      e.attackTimer = 99;
      e.moveTimer = 99;
      e.mobCds = e.mobCds.map(() => 99);
    }
    enemies[0].x = 5;
    enemies[0].y = 2;
    hero.slotCds = [...cds];
    hero.ult = 0;
    hero.attackTimer = 99;
    hero.moveTimer = 99;
    for (let t = 0; t < ticks; t++) stepBattle(b, 0.01);
    const names = new Set(skills.map((id) => SKILL_MAP[id].name));
    const casts = b.fx.filter((f) => f.kind === 'text' && !!f.text && names.has(f.text)).map((f) => f.text!);
    return { b, hero, casts };
  }

  const def = castTest([0, 1, 2, 3], [0, 0, 0, 0], 4);
  check(JSON.stringify(def.b.castOrder) === '[0,1,2,3]', 'battle copies the cast order queue');
  check(
    JSON.stringify(def.casts) === JSON.stringify(['Rally Cry', 'Ember', 'Frost Shard', 'Gale Whisper']),
    `auto-cast follows default order 1-2-3-4 (${def.casts.join(' > ')})`,
  );

  const reordered = castTest([2, 0, 3, 1], [0, 0, 0, 0], 4);
  check(JSON.stringify(reordered.b.castOrder) === '[2,0,3,1]', 'battle keeps a custom cast order');
  check(
    JSON.stringify(reordered.casts) === JSON.stringify(['Frost Shard', 'Rally Cry', 'Gale Whisper', 'Ember']),
    `auto-cast follows the custom cast order, not slot order (${reordered.casts.join(' > ')})`,
  );

  const buffFirst = castTest([0, 1, 2, 3], [0, 0, 0, 0], 1);
  const buffSecond = castTest([1, 0, 2, 3], [0, 0, 0, 0], 1);
  check(
    buffFirst.hero.buffAtk > 0 && buffSecond.hero.buffAtk === 0,
    'cast order decides whether the buff lands before the attack',
  );

  const skip = castTest([0, 1, 2, 3], [5, 0, 3, 0], 3);
  check(
    JSON.stringify(skip.casts) === JSON.stringify(['Ember', 'Gale Whisper']),
    `auto-cast skips skills on cooldown (${skip.casts.join(' > ')})`,
  );

  // Queue preview for the battle skill bar highlight.
  const previewNext = castTest([2, 0, 3, 1], [0, 0, 0, 0], 1);
  check(
    JSON.stringify(previewNext.casts) === JSON.stringify(['Frost Shard']) && nextAutoCastSlot(previewNext.b) === 0,
    `queue preview points at the next cast in queue order (slot ${nextAutoCastSlot(previewNext.b) + 1})`,
  );
  const previewSkip = castTest([0, 1, 2, 3], [5, 0, 3, 0], 1);
  check(
    JSON.stringify(previewSkip.casts) === JSON.stringify(['Ember']) && nextAutoCastSlot(previewSkip.b) === 3,
    `queue preview skips cooling slots (slot ${nextAutoCastSlot(previewSkip.b) + 1})`,
  );
  const healFirst = castTest(
    [0, 1, 2, 3],
    [0, 0, 0, 0],
    1,
    [null, null, null, null],
    ['mend', 'ember', 'frost_shard', 'gale_whisper'],
  );
  check(
    JSON.stringify(healFirst.casts) === JSON.stringify(['Ember']) && nextAutoCastSlot(healFirst.b) === 2,
    `queue preview skips a heal when nobody is hurt (slot ${nextAutoCastSlot(healFirst.b) + 1})`,
  );
  check(nextAutoCastSlot(def.b) === -1, 'queue preview is empty while every skill is on cooldown');
  previewNext.hero.stun = 1;
  check(nextAutoCastSlot(previewNext.b) === -1, 'queue preview is off while the hero is stunned');
  previewNext.hero.stun = 0;
  previewNext.b.autoSkills = false;
  check(nextAutoCastSlot(previewNext.b) === -1, 'queue preview is off in manual skill mode');
  const plain = castTest([0, 1, 2, 3], [0, 0, 0, 0], 1);
  check(
    plain.hero.slotCds[0] === SKILL_MAP['rally_cry'].cooldown,
    'without cooldown passives a cast uses the full cooldown',
  );
  const hastedP = makePlayer({ level: 10, cls: 'staff', party: [], skills: staffSkills, slotLevels: [1, 1, 1, 1] });
  hastedP.passives = ['quick_breath', null, null, null];
  const expectedCdr = heroStats(hastedP).cooldownPct;
  const hasted = castTest([0, 1, 2, 3], [0, 0, 0, 0], 1, ['quick_breath', null, null, null]);
  const expectedCd = SKILL_MAP['rally_cry'].cooldown * (1 - expectedCdr);
  check(
    expectedCdr > 0 && Math.abs(hasted.hero.slotCds[0] - expectedCd) < 1e-6 && hasted.hero.slotCds[0] < plain.hero.slotCds[0],
    `cooldown passive shortens skill cooldowns (${plain.hero.slotCds[0]}s -> ${hasted.hero.slotCds[0].toFixed(2)}s)`,
  );

  // Store action for the queue.
  actions.setCastOrder([2, 0, 3, 1]);
  check(JSON.stringify(getGameState().player!.castOrder) === '[2,0,3,1]', 'setCastOrder stores a custom order');
  actions.setCastOrder([1, 1, 9, 2]);
  check(JSON.stringify(getGameState().player!.castOrder) === '[1,2,0,3]', 'setCastOrder cleans invalid input into a full order');
  actions.setCastOrder([0, 1, 2, 3]);
  check(JSON.stringify(getGameState().player!.castOrder) === '[0,1,2,3]', 'setCastOrder restores order 1-2-3-4');
}

// ---------------------------------------------------------------------------
// 6. Advanced jobs
// ---------------------------------------------------------------------------

{
  const freshJob = makePlayer({ level: 1, cls: 'sword', party: [], skills: [] });
  check(currentJob(freshJob) === null && jobTier(freshJob) === 1, 'new hero starts at job Tier 1');
  check(jobStatus(freshJob, 'vanguard') === 'level' && jobStatus(freshJob, 'invoker') === 'level', 'jobs are level-gated before their tier opens');
  check(unlockJobFor(freshJob, 'vanguard') === null && freshJob.unlockedJobs.length === 0, 'unlockJobFor refuses a locked job');

  const sword6 = makePlayer({ level: 6, cls: 'sword', party: [], skills: [] });
  check(jobStatus(sword6, 'vanguard') === 'available' && jobStatus(sword6, 'bladeborn') === 'level', 'Lv 6 Warrior can unlock Tier 2 Vanguard; Tier 3 waits for Lv 11');
  check(jobStatus(sword6, 'invoker') === 'class' && jobStatus(sword6, 'stormcaller') === 'level', 'Mage jobs stay locked while playing Warrior');
  check(eligibleJobs(sword6).map((j) => j.id).join(',') === 'vanguard', 'eligibleJobs lists only the ready job');
  check(passiveAvailable(sword6, 'vanguard_oath') === false, 'job passive is locked before the job unlocks');
  check(
    JSON.stringify(normalizePassives(['vanguard_oath', 'keen_edge', null, null], 6, [])) === '[null,"keen_edge",null,null]',
    'normalizePassives rejects an unearned job passive',
  );
  const vanguard = unlockJobFor(sword6, 'vanguard');
  check(vanguard?.id === 'vanguard' && sword6.unlockedJobs.includes('vanguard'), 'unlockJobFor unlocks Vanguard at Lv 6 Warrior');
  check(currentJob(sword6)?.id === 'vanguard' && jobTier(sword6) === 2 && jobForClass(sword6, 'sword')?.id === 'vanguard', 'currentJob and jobTier report Tier 2 Vanguard');
  check(sword6.passives[0] === 'vanguard_oath' && equippedPassives(sword6)[0] === 'vanguard_oath', 'unlocking a job auto-equips its passive into an open slot');
  check(jobForClass(sword6, 'staff') === null, 'Warrior job does not set a Mage job');
  check(unlockJobFor(sword6, 'vanguard') === null, 'unlocking the same job twice is refused');
  check(
    (vanguard?.skillIds ?? []).length >= 6 && (vanguard?.skillIds ?? []).every((id) => sword6.ownedSkills[id] === 1),
    'unlocking a job grants its 6 skills',
  );
  check(passiveAvailable(sword6, 'vanguard_oath') === true && passiveAvailable(sword6, 'invoker_surge') === false, 'unlocking Vanguard makes only its own passive available');
  check(
    JSON.stringify(normalizePassives(['vanguard_oath', 'keen_edge', null, null], 6, sword6.unlockedJobs)) === '["vanguard_oath","keen_edge",null,null]',
    'normalizePassives accepts an unlocked job passive',
  );
  const withJobPassive = structuredClone(sword6);
  withJobPassive.passives = ['vanguard_oath', null, null, null];
  const withoutJobPassive = structuredClone(sword6);
  withoutJobPassive.passives = [null, null, null, null];
  check(
    heroStats(withJobPassive).def > heroStats(withoutJobPassive).def && heroStats(withJobPassive).atk > heroStats(withoutJobPassive).atk,
    'equipped job passive raises hero stats',
  );
  const storedButLocked = structuredClone(sword6);
  storedButLocked.unlockedJobs = [];
  storedButLocked.passives = ['vanguard_oath', null, null, null];
  normalizePlayer(storedButLocked);
  check(JSON.stringify(storedButLocked.passives) === '[null,null,null,null]', 'normalizePlayer drops a job passive when its job is not unlocked');

  const sword11 = makePlayer({ level: 11, cls: 'sword', party: [], skills: [] });
  check(jobStatus(sword11, 'vanguard') === 'available' && jobStatus(sword11, 'bladeborn') === 'tier', 'Lv 11 Warrior must unlock Tier 2 Vanguard before Tier 3 Bladeborn');
  check(unlockJobFor(sword11, 'bladeborn') === null && sword11.unlockedJobs.length === 0, 'unlockJobFor refuses Tier 3 while Tier 2 is locked');
  check(eligibleJobs(sword11).map((j) => j.id).join(',') === 'vanguard', 'eligibleJobs offers only Tier 2 until Tier 2 unlocks');
  unlockJobFor(sword11, 'vanguard');
  check(jobStatus(sword11, 'bladeborn') === 'available', 'Tier 3 becomes available after Tier 2 unlocks');
  const bladeborn = unlockJobFor(sword11, 'bladeborn');
  check(bladeborn?.id === 'bladeborn' && jobTier(sword11) === 3, 'Tier 3 Bladeborn unlocks after Vanguard');
  check(sword11.passives[0] === 'vanguard_oath' && sword11.passives[1] === 'bladeborn_edge', 'each job passive auto-equips into the next open passive slot');

  const staff12 = makePlayer({ level: 12, cls: 'staff', party: [], skills: [] });
  const staffUnlocked = unlockEligibleJobs(staff12);
  check(staffUnlocked.map((j) => j.id).join(',') === 'invoker,stormcaller', 'Mage Lv 12 unlocks Invoker then Stormcaller');
  check(staff12.unlockedJobs.join(',') === 'invoker,stormcaller' && currentJob(staff12)?.id === 'stormcaller' && jobTier(staff12) === 3, 'highest unlocked job sets the current tier (Tier 3 Stormcaller)');
  check(staff12.passives[0] === 'invoker_surge' && staff12.passives[1] === 'stormcaller_flow', 'chained Mage unlocks auto-equip both job passives in tier order');
  check(
    JOBS.filter((j) => j.baseClass === 'staff').every((j) => j.skillIds.every((id) => staff12.ownedSkills[id] === 1)),
    'both Mage jobs grant all 12 job skills',
  );
  check(staff12.ownedSkills['bastion_crash'] === undefined, 'Mage unlock does not grant Warrior job skills');
  check(eligibleJobs(staff12).length === 0 && unlockEligibleJobs(staff12).length === 0, 'unlocking again grants nothing');

  // A summon unlocks eligible jobs and keeps pity and rates unchanged.
  const puller = makePlayer({ level: 6, cls: 'sword', party: [], skills: [] });
  puller.dawnium = 1000;
  puller.gacha = { pityRare: 0, pityEpic: 0, pityLegend: 69, totalPulls: 0 };
  const pulled = pullGacha(puller, 1);
  check(!!pulled && pulled.unlockedJobs.length === 1 && pulled.unlockedJobs[0].id === 'vanguard', 'a summon unlocks the ready job for the base class');
  check(!!pulled && pulled.player.unlockedJobs.includes('vanguard') && pulled.unlockedJobs[0].skillIds.every((id) => pulled.player.ownedSkills[id] === 1), 'summon-unlocked job grants its skills');
  check(!!pulled && pulled.player.passives[0] === 'vanguard_oath', 'summon-unlocked job auto-equips its passive');
  check(!!pulled && pulled.player.gacha.pityLegend === 0 && pulled.results[0].skill.rarity === 'legendary', 'summon job unlock keeps Legendary pity at 70');
  const lowPuller = makePlayer({ level: 5, cls: 'sword', party: [], skills: [] });
  lowPuller.dawnium = 1000;
  const lowPull = pullGacha(lowPuller, 1);
  check(!!lowPull && lowPull.unlockedJobs.length === 0 && lowPull.player.unlockedJobs.length === 0, 'a summon below the level gate unlocks no job');

  check(normalizeUnlockedJobs(['constructor', 'vanguard', 'vanguard', 'ghost']).join(',') === 'vanguard', 'normalizeUnlockedJobs keeps only real unique job ids');
  check(
    jobsUnlockedByLevel('sword', 5, 6).map((j) => j.name).join(',') === 'Vanguard' &&
      jobsUnlockedByLevel('sword', 6, 10).length === 0 &&
      jobsUnlockedByLevel('staff', 10, 11).map((j) => j.name).join(',') === 'Stormcaller',
    'level-up job gates fire at Lv 6 and Lv 11',
  );
}

{
  // Store: Summon unlock action, job passive gate and job tier switching.
  actions.newGame();
  const freshStore = getGameState().player!;
  check(freshStore.unlockedJobs.length === 0 && jobTier(freshStore) === 1, 'new store player starts at Tier 1 with no jobs');
  actions.unlockJob('vanguard');
  check(getGameState().player!.unlockedJobs.length === 0, 'Summon refuses Vanguard before Lv 6');
  actions.equipPassive(0, 'vanguard_oath');
  check(getGameState().player!.passives[0] === null, 'equipPassive refuses a locked job passive');

  const realNow = Date.now;
  Date.now = () => realNow() + 12 * 3600 * 1000;
  try {
    actions.claimIdle(true);
  } finally {
    Date.now = realNow;
  }
  const leveled = getGameState().player!;
  check(leveled.level >= 11, `idle XP reaches Lv ${leveled.level} (both job tiers open)`);
  actions.unlockJob('vanguard');
  const afterVanguard = getGameState().player!;
  check(afterVanguard.unlockedJobs.join(',') === 'vanguard' && jobTier(afterVanguard) === 2, 'Summon unlocks Tier 2 Vanguard at Lv 6+');
  check(afterVanguard.passives[0] === 'vanguard_oath' && equippedPassives(afterVanguard)[0] === 'vanguard_oath', 'Summon unlock auto-equips the job passive');
  actions.unlockJob('invoker');
  check(getGameState().player!.unlockedJobs.join(',') === 'vanguard', 'Summon refuses Invoker while playing Warrior');
  actions.unlockJob('bladeborn');
  const afterBladeborn = getGameState().player!;
  check(afterBladeborn.unlockedJobs.join(',') === 'vanguard,bladeborn' && jobTier(afterBladeborn) === 3 && currentJob(afterBladeborn)?.id === 'bladeborn', 'Summon unlocks Tier 3 Bladeborn at Lv 11+');
  check(afterBladeborn.passives[1] === 'bladeborn_edge', 'second job passive fills the next open slot');
  check(
    JOBS.find((j) => j.id === 'bladeborn')!.skillIds.every((id) => id in afterBladeborn.ownedSkills),
    'Summon job unlock adds the 6 Bladeborn skills to owned skills',
  );
  actions.switchClass('staff');
  const asStaff = getGameState().player!;
  check(currentJob(asStaff) === null && jobTier(asStaff) === 1, 'switching to Mage shows Tier 1 until a Mage job unlocks');
  actions.unlockJob('invoker');
  check(getGameState().player!.unlockedJobs.includes('invoker') && jobTier(getGameState().player!) === 2, 'Summon unlocks Mage Tier 2 Invoker after switching class');
  check(getGameState().player!.passives[2] === 'invoker_surge', 'Invoker passive auto-equips into the first free slot');
  actions.equipPassive(0, 'invoker_surge');
  const withInvokerPassive = getGameState().player!;
  check(withInvokerPassive.passives[0] === 'invoker_surge' && equippedPassives(withInvokerPassive).includes('invoker_surge'), 'equipPassive moves an unlocked job passive and keeps it in the equipped list');
  check(
    heroStats(withInvokerPassive).atk > heroStats({ ...withInvokerPassive, passives: [null, null, null, null] }).atk,
    'equipped job passive applies in store hero stats',
  );
  actions.unlockJob('ghost');
  check(getGameState().player!.unlockedJobs.length === 3, 'Summon ignores unknown job ids');
  actions.pull(1);
  const afterPull = getGameState().player!;
  check(afterPull.unlockedJobs.includes('stormcaller') && jobTier(afterPull) === 3, 'a Summon pull unlocks Stormcaller for the Mage at Lv 11+');
  check(afterPull.passives[2] === 'stormcaller_flow' && equippedPassives(afterPull).includes('stormcaller_flow'), 'pulled job passive auto-equips into the free slot');
  actions.closeGachaReveal();
}

// ---------------------------------------------------------------------------
// 7. Battle simulations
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
