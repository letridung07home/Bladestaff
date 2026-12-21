import type { Element, HeroClass, JobDef, PassiveDef, PassiveStat, Rarity, SkillDef, SkillType, Targeting } from './types';

export const ELEMENTS: Element[] = ['fire', 'water', 'wind', 'earth', 'light', 'dark'];

export const CLASS_TITLE: Record<HeroClass, string> = {
  sword: 'Warrior',
  staff: 'Mage',
};

export const ELEMENT_INFO: Record<Element, { name: string; icon: 'flame' | 'drop' | 'wind' | 'mountain' | 'light' | 'dark'; color: string }> = {
  fire: { name: 'Fire', icon: 'flame', color: '#ff8057' },
  water: { name: 'Water', icon: 'drop', color: '#58beff' },
  wind: { name: 'Wind', icon: 'wind', color: '#6fe7a9' },
  earth: { name: 'Earth', icon: 'mountain', color: '#dbb16a' },
  light: { name: 'Light', icon: 'light', color: '#ffe17a' },
  dark: { name: 'Dark', icon: 'dark', color: '#c29bff' },
};

/** Elemental cycle: fire > wind > earth > water > fire, and light <-> dark. */
export const ELEMENT_STRONG: Record<Element, Element> = {
  fire: 'wind',
  wind: 'earth',
  earth: 'water',
  water: 'fire',
  light: 'dark',
  dark: 'light',
};

export function elementMultiplier(attack: Element, defend: Element): number {
  if (ELEMENT_STRONG[attack] === defend) return 1.25;
  if (ELEMENT_STRONG[defend] === attack) return 0.8;
  return 1;
}

export const RARITY_ORDER: Rarity[] = ['common', 'rare', 'epic', 'legendary'];
export const RARITY_NAME: Record<Rarity, string> = {
  common: 'Common',
  rare: 'Rare',
  epic: 'Epic',
  legendary: 'Legendary',
};
export const RARITY_COLOR: Record<Rarity, string> = {
  common: '#a7b4d4',
  rare: '#5fb0ff',
  epic: '#c27dff',
  legendary: '#ffcb52',
};

export const GACHA_RATES: Record<Rarity, number> = {
  legendary: 0.01,
  epic: 0.08,
  rare: 0.22,
  common: 0.69,
};

export const DUPE_REFUND: Record<Rarity, number> = {
  common: 15,
  rare: 45,
  epic: 150,
  legendary: 500,
};

export const PITY = { rare: 10, epic: 30, legendary: 70 };

export const SKILLS: SkillDef[] = [
  // ---------- Starters (not in the gacha pool) ----------
  {
    id: 'slash', name: 'Slash', class: 'sword', element: 'light', rarity: 'common', type: 'attack', targeting: 'single',
    power: 1.25, cooldown: 3.5, range: 1, icon: 'sword', desc: 'A quick cut with your blade. Deals 125% ATK to one foe in reach.', pool: false,
  },
  {
    id: 'spirit_bolt', name: 'Spirit Bolt', class: 'staff', element: 'light', rarity: 'common', type: 'attack', targeting: 'single',
    power: 1.3, cooldown: 3.5, range: 4, icon: 'sparkle', desc: 'A dart of raw mana. Deals 130% ATK to one foe within 4 tiles.', pool: false,
  },
  {
    id: 'mend', name: 'Mend', class: 'staff', element: 'light', rarity: 'common', type: 'heal', targeting: 'single',
    power: 0.95, cooldown: 7, range: 0, icon: 'heal', desc: 'Restores HP to the most wounded ally.', pool: false,
  },
  {
    id: 'guard_stance', name: 'Guard Stance', class: 'sword', element: 'earth', rarity: 'common', type: 'shield', targeting: 'single',
    power: 0.75, cooldown: 9, range: 0, icon: 'shield', desc: 'Braces you behind a barrier that absorbs damage.', pool: false,
  },

  // ---------- Common (16) ----------
  {
    id: 'cleave', name: 'Cleave', class: 'sword', element: 'earth', rarity: 'common', type: 'attack', targeting: 'single',
    power: 1.5, cooldown: 4.2, range: 2, icon: 'sword', desc: 'A heavy overhead chop. Deals 150% ATK to one foe within 2 tiles.', pool: true,
  },
  {
    id: 'piercing_thrust', name: 'Piercing Thrust', class: 'sword', element: 'wind', rarity: 'common', type: 'attack', targeting: 'single',
    power: 1.65, cooldown: 5, range: 2, icon: 'bolt', desc: 'A fast lunge. Deals 165% ATK to one foe within 2 tiles.', pool: true,
  },
  {
    id: 'iron_wave', name: 'Iron Wave', class: 'sword', element: 'water', rarity: 'common', type: 'attack', targeting: 'aoe',
    power: 1.0, cooldown: 5.5, range: 2, icon: 'wind', desc: 'A sweeping shockwave. Hits a foe and all adjacent foes for 100% ATK.', pool: true,
  },
  {
    id: 'rally_cry', name: 'Rally Cry', class: 'sword', element: 'light', rarity: 'common', type: 'buff', targeting: 'single',
    power: 1, cooldown: 12, range: 0, icon: 'crown', desc: 'A fearless shout. Raises your ATK by 22% for 6 seconds.', pool: true, buffAtk: 0.22, buffDur: 6,
  },
  {
    id: 'swift_cut', name: 'Swift Cut', class: 'sword', element: 'light', rarity: 'common', type: 'attack', targeting: 'single',
    power: 1.1, cooldown: 2.6, range: 2, icon: 'sword', desc: 'A lightning-fast slash. Deals 110% ATK to one foe within 2 tiles.', pool: true,
  },
  {
    id: 'ember', name: 'Ember', class: 'staff', element: 'fire', rarity: 'common', type: 'attack', targeting: 'single',
    power: 1.4, cooldown: 4, range: 4, icon: 'flame', desc: 'A flickering spark. Deals 140% Fire damage to one foe within 4 tiles.', pool: true,
  },
  {
    id: 'frost_shard', name: 'Frost Shard', class: 'staff', element: 'water', rarity: 'common', type: 'attack', targeting: 'single',
    power: 1.45, cooldown: 4, range: 4, icon: 'frost', desc: 'A splinter of ice. Deals 145% Water damage to one foe within 4 tiles.', pool: true,
  },
  {
    id: 'gale_whisper', name: 'Gale Whisper', class: 'staff', element: 'wind', rarity: 'common', type: 'attack', targeting: 'chain',
    power: 0.85, cooldown: 5, range: 4, icon: 'wind', desc: 'A gust that leaps between foes. Hits 2 enemies for 85% Wind damage.', pool: true, hits: 2,
  },
  {
    id: 'stone_skin', name: 'Stone Skin', class: 'staff', element: 'earth', rarity: 'common', type: 'shield', targeting: 'single',
    power: 0.8, cooldown: 10, range: 0, icon: 'shield', desc: 'Hardens your skin like stone, granting a shield.', pool: true,
  },
  {
    id: 'arcane_spark', name: 'Arcane Spark', class: 'staff', element: 'light', rarity: 'common', type: 'attack', targeting: 'single',
    power: 1.1, cooldown: 2.6, range: 4, icon: 'sparkle', desc: 'A rapid pulse of mana. Deals 110% Light damage to one foe within 4 tiles.', pool: true,
  },
  {
    id: 'scorch_cut', name: 'Scorch Cut', class: 'sword', element: 'fire', rarity: 'common', type: 'attack', targeting: 'single',
    power: 1.5, cooldown: 4.2, range: 2, icon: 'flame', desc: 'A heated slash. Deals 150% Fire damage to one foe within 2 tiles.', pool: true,
  },
  {
    id: 'zephyr_feint', name: 'Zephyr Feint', class: 'sword', element: 'wind', rarity: 'common', type: 'attack', targeting: 'single',
    power: 1.15, cooldown: 2.8, range: 2, icon: 'wind', desc: 'A quick feint with a following cut. Deals 115% Wind damage to one foe within 2 tiles.', pool: true,
  },
  {
    id: 'dusk_jab', name: 'Dusk Jab', class: 'sword', element: 'dark', rarity: 'common', type: 'attack', targeting: 'single',
    power: 1.55, cooldown: 4.4, range: 2, icon: 'dark', desc: 'A short strike from the shadows. Deals 155% Dark damage to one foe within 2 tiles.', pool: true,
  },
  {
    id: 'clay_bolt', name: 'Clay Bolt', class: 'staff', element: 'earth', rarity: 'common', type: 'attack', targeting: 'single',
    power: 1.45, cooldown: 4.1, range: 4, icon: 'mountain', desc: 'A hardened clod of earth. Deals 145% Earth damage to one foe within 4 tiles.', pool: true,
  },
  {
    id: 'shade_wisp', name: 'Shade Wisp', class: 'staff', element: 'dark', rarity: 'common', type: 'attack', targeting: 'single',
    power: 1.4, cooldown: 4.1, range: 4, icon: 'dark', desc: 'A drifting mote of gloom. Deals 140% Dark damage to one foe within 4 tiles.', pool: true,
  },
  {
    id: 'moss_mend', name: 'Moss Mend', class: 'staff', element: 'earth', rarity: 'common', type: 'heal', targeting: 'single',
    power: 1.0, cooldown: 7.5, range: 0, icon: 'heal', desc: 'Soothing moss closes wounds. Restores HP to the most wounded ally.', pool: true,
  },

  // ---------- Rare (27) ----------
  {
    id: 'whirlwind', name: 'Whirlwind', class: 'sword', element: 'wind', rarity: 'rare', type: 'attack', targeting: 'aoe',
    power: 1.25, cooldown: 6, range: 2, icon: 'wind', desc: 'Spin through your foes. Deals 125% Wind damage to a foe and all adjacent foes.', pool: true,
  },
  {
    id: 'flame_arc', name: 'Flame Arc', class: 'sword', element: 'fire', rarity: 'rare', type: 'attack', targeting: 'aoe',
    power: 1.3, cooldown: 6.5, range: 2, icon: 'flame', desc: 'A blazing crescent. Deals 130% Fire damage to a foe and all adjacent foes.', pool: true,
  },
  {
    id: 'frostbite_edge', name: 'Frostbite Edge', class: 'sword', element: 'water', rarity: 'rare', type: 'attack', targeting: 'single',
    power: 1.9, cooldown: 5.8, range: 2, icon: 'frost', desc: 'Deals 190% Water damage and stuns the target for 1.2 seconds.', pool: true, stun: 1.2,
  },
  {
    id: 'thunder_strike', name: 'Thunder Strike', class: 'sword', element: 'wind', rarity: 'rare', type: 'attack', targeting: 'chain',
    power: 1.15, cooldown: 5.8, range: 2, icon: 'bolt', desc: 'Calls down lightning. Hits 2 foes for 115% Wind damage and stuns them briefly.', pool: true, hits: 2, stun: 0.7,
  },
  {
    id: 'fireball', name: 'Fireball', class: 'staff', element: 'fire', rarity: 'rare', type: 'attack', targeting: 'aoe',
    power: 1.35, cooldown: 5.5, range: 5, icon: 'flame', desc: 'Hurls an exploding orb. Deals 135% Fire damage to a foe and adjacent foes.', pool: true,
  },
  {
    id: 'ice_lance', name: 'Ice Lance', class: 'staff', element: 'water', rarity: 'rare', type: 'attack', targeting: 'single',
    power: 2.0, cooldown: 5.2, range: 5, icon: 'frost', desc: 'A piercing spear of ice. Deals 200% Water damage and stuns for 1.2 seconds.', pool: true, stun: 1.2,
  },
  {
    id: 'chain_lightning', name: 'Chain Lightning', class: 'staff', element: 'wind', rarity: 'rare', type: 'attack', targeting: 'chain',
    power: 1.2, cooldown: 6, range: 5, icon: 'bolt', desc: 'Arcs between enemies. Hits 3 foes for 120% Wind damage.', pool: true, hits: 3,
  },
  {
    id: 'healing_bloom', name: 'Healing Bloom', class: 'staff', element: 'light', rarity: 'rare', type: 'heal', targeting: 'single',
    power: 1.55, cooldown: 8, range: 0, icon: 'heal', desc: 'A flower of light. Restores a large amount of HP to the most wounded ally.', pool: true,
  },
  {
    id: 'aqua_veil', name: 'Aqua Veil', class: 'staff', element: 'water', rarity: 'rare', type: 'shield', targeting: 'single',
    power: 1.25, cooldown: 11, range: 0, icon: 'shield', desc: 'Wraps you in flowing water that absorbs damage.', pool: true,
  },
  {
    id: 'radiant_lance', name: 'Radiant Lance', class: 'staff', element: 'light', rarity: 'rare', type: 'attack', targeting: 'single',
    power: 2.05, cooldown: 5.2, range: 5, icon: 'light', desc: 'A spear of sunlight. Deals 205% Light damage to one foe within 5 tiles.', pool: true,
  },
  {
    id: 'faultline_blow', name: 'Faultline Blow', class: 'sword', element: 'earth', rarity: 'rare', type: 'attack', targeting: 'single',
    power: 1.95, cooldown: 5.8, range: 2, icon: 'mountain', desc: 'A ground-splitting strike. Deals 195% Earth damage and stuns the target for 1 second.', pool: true, stun: 1,
  },
  {
    id: 'lunar_edge', name: 'Lunar Edge', class: 'sword', element: 'light', rarity: 'rare', type: 'attack', targeting: 'single',
    power: 1.9, cooldown: 5.6, range: 2, icon: 'light', desc: 'A pale crescent slash. Deals 190% Light damage to one foe within 2 tiles.', pool: true,
  },
  {
    id: 'shadow_rend', name: 'Shadow Rend', class: 'sword', element: 'dark', rarity: 'rare', type: 'attack', targeting: 'aoe',
    power: 1.4, cooldown: 6.4, range: 2, icon: 'dark', desc: 'Tearing claws of shade. Deals 140% Dark damage to a foe and all adjacent foes.', pool: true,
  },
  {
    id: 'tidal_crash', name: 'Tidal Crash', class: 'sword', element: 'water', rarity: 'rare', type: 'attack', targeting: 'aoe',
    power: 1.35, cooldown: 6.2, range: 2, icon: 'waves', desc: 'A crashing wave of steel. Deals 135% Water damage to a foe and all adjacent foes.', pool: true,
  },
  {
    id: 'silt_cyclone', name: 'Silt Cyclone', class: 'staff', element: 'earth', rarity: 'rare', type: 'attack', targeting: 'aoe',
    power: 1.4, cooldown: 6.2, range: 5, icon: 'mountain', desc: 'A whirling storm of grit. Deals 140% Earth damage to a foe and adjacent foes.', pool: true,
  },
  {
    id: 'umbra_bolt', name: 'Umbra Bolt', class: 'staff', element: 'dark', rarity: 'rare', type: 'attack', targeting: 'single',
    power: 2.1, cooldown: 5.4, range: 5, icon: 'dark', desc: 'A condensed bolt of night. Deals 210% Dark damage to one foe within 5 tiles.', pool: true,
  },
  {
    id: 'breeze_mend', name: 'Breeze Mend', class: 'staff', element: 'wind', rarity: 'rare', type: 'heal', targeting: 'single',
    power: 1.6, cooldown: 8.2, range: 0, icon: 'heal', desc: 'A gentle wind carries relief. Restores a large amount of HP to the most wounded ally.', pool: true,
  },
  {
    id: 'cinder_lance', name: 'Cinder Lance', class: 'staff', element: 'fire', rarity: 'rare', type: 'attack', targeting: 'single',
    power: 2.15, cooldown: 5.4, range: 5, icon: 'flame', desc: 'A needle of white-hot ash. Deals 215% Fire damage to one foe within 5 tiles.', pool: true,
  },

  // ---------- Epic (25) ----------
  {
    id: 'crimson_nova', name: 'Crimson Nova', class: 'sword', element: 'fire', rarity: 'epic', type: 'attack', targeting: 'aoe',
    power: 1.9, cooldown: 8, range: 2, icon: 'flame', desc: 'Bursts into flame. Deals 190% Fire damage to a foe and adjacent foes and stuns them for 1 second.', pool: true, stun: 1,
  },
  {
    id: 'stormbreaker', name: 'Stormbreaker', class: 'sword', element: 'wind', rarity: 'epic', type: 'attack', targeting: 'chain',
    power: 1.6, cooldown: 7.5, range: 2, icon: 'bolt', desc: 'A tempest of steel. Hits 3 foes for 160% Wind damage.', pool: true, hits: 3,
  },
  {
    id: 'dawnbreaker', name: 'Dawnbreaker', class: 'sword', element: 'light', rarity: 'epic', type: 'attack', targeting: 'single',
    power: 2.95, cooldown: 7.2, range: 2, icon: 'light', desc: 'A sunlit executioner strike. Deals 295% Light damage to one foe.', pool: true,
  },
  {
    id: 'meteor', name: 'Meteor', class: 'staff', element: 'fire', rarity: 'epic', type: 'attack', targeting: 'aoe',
    power: 2.05, cooldown: 8.5, range: 5, icon: 'flame', desc: 'Calls a falling star. Deals 205% Fire damage to a foe and adjacent foes.', pool: true,
  },
  {
    id: 'blizzard', name: 'Blizzard', class: 'staff', element: 'water', rarity: 'epic', type: 'attack', targeting: 'all',
    power: 1.1, cooldown: 9.5, range: 0, icon: 'frost', desc: 'A freezing storm. Deals 110% Water damage to all foes and stuns them for 0.8 seconds.', pool: true, stun: 0.8,
  },
  {
    id: 'void_lance', name: 'Void Lance', class: 'staff', element: 'dark', rarity: 'epic', type: 'attack', targeting: 'single',
    power: 3.1, cooldown: 7.5, range: 5, icon: 'dark', desc: 'Pierces a foe with nothingness. Deals 310% Dark damage to one foe.', pool: true,
  },
  {
    id: 'sanctuary', name: 'Sanctuary', class: 'staff', element: 'light', rarity: 'epic', type: 'heal', targeting: 'all',
    power: 0.95, cooldown: 11, range: 0, icon: 'heal', desc: 'A hallowed circle. Restores HP to every ally.', pool: true,
  },
  {
    id: 'cinder_waltz', name: 'Cinder Waltz', class: 'sword', element: 'fire', rarity: 'epic', type: 'attack', targeting: 'aoe',
    power: 2.05, cooldown: 8.4, range: 2, icon: 'flame', desc: 'A spinning dance of embers. Deals 205% Fire damage to a foe and adjacent foes and stuns them for 1 second.', pool: true, stun: 1,
  },
  {
    id: 'hoarfrost_chain', name: 'Hoarfrost Chain', class: 'sword', element: 'water', rarity: 'epic', type: 'attack', targeting: 'chain',
    power: 1.7, cooldown: 7.8, range: 2, icon: 'frost', desc: 'Rime leaps from blade to foe. Hits 4 foes for 170% Water damage and stuns them for 0.8 seconds.', pool: true, hits: 4, stun: 0.8,
  },
  {
    id: 'tectonic_roar', name: 'Tectonic Roar', class: 'sword', element: 'earth', rarity: 'epic', type: 'attack', targeting: 'aoe',
    power: 2.0, cooldown: 8.6, range: 2, icon: 'mountain', desc: 'The ground answers your strike. Deals 200% Earth damage to a foe and adjacent foes and stuns them for 1.2 seconds.', pool: true, stun: 1.2,
  },
  {
    id: 'aurora_veil', name: 'Aurora Veil', class: 'staff', element: 'light', rarity: 'epic', type: 'shield', targeting: 'single',
    power: 1.9, cooldown: 12, range: 0, icon: 'light', desc: 'Ribbons of dawn light wrap you in a strong shield.', pool: true,
  },
  {
    id: 'gravemark', name: 'Gravemark', class: 'staff', element: 'dark', rarity: 'epic', type: 'attack', targeting: 'aoe',
    power: 2.2, cooldown: 8.8, range: 5, icon: 'dark', desc: 'A crushing seal of void. Deals 220% Dark damage to a foe and adjacent foes.', pool: true,
  },
  {
    id: 'verdant_requiem', name: 'Verdant Requiem', class: 'staff', element: 'earth', rarity: 'epic', type: 'heal', targeting: 'all',
    power: 1.15, cooldown: 11.5, range: 0, icon: 'tree', desc: 'Life surges from the soil. Restores HP to every ally.', pool: true,
  },
  {
    id: 'gale_shear', name: 'Gale Shear', class: 'staff', element: 'wind', rarity: 'epic', type: 'attack', targeting: 'single',
    power: 3.2, cooldown: 7.6, range: 5, icon: 'wind', desc: 'A razor edge of storm air. Deals 320% Wind damage to one foe within 5 tiles.', pool: true,
  },

  // ---------- Legendary (12) ----------
  {
    id: 'ragnarok', name: 'Ragnarok Edge', class: 'sword', element: 'fire', rarity: 'legendary', type: 'attack', targeting: 'all',
    power: 2.2, cooldown: 14, range: 0, icon: 'flame', desc: 'The blade that ends worlds. Deals 220% Fire damage to all foes.', pool: true,
  },
  {
    id: 'eclipse_fang', name: 'Eclipse Fang', class: 'sword', element: 'dark', rarity: 'legendary', type: 'attack', targeting: 'single',
    power: 4.6, cooldown: 10, range: 2, icon: 'dark', desc: 'A devouring bite of shadow. Deals 460% Dark damage to one foe.', pool: true,
  },
  {
    id: 'astral_requiem', name: 'Astral Requiem', class: 'staff', element: 'light', rarity: 'legendary', type: 'attack', targeting: 'all',
    power: 2.0, cooldown: 14, range: 0, icon: 'star', desc: 'A hymn of falling stars. Deals 200% Light damage to all foes.', pool: true,
  },
  {
    id: 'abyssal_choir', name: 'Abyssal Choir', class: 'staff', element: 'dark', rarity: 'legendary', type: 'attack', targeting: 'chain',
    power: 1.9, cooldown: 12, range: 5, icon: 'dark', desc: 'Voices from the deep. Hits 4 foes for 190% Dark damage.', pool: true, hits: 4,
  },
  {
    id: 'aurelian_cataclysm', name: 'Aurelian Cataclysm', class: 'sword', element: 'light', rarity: 'legendary', type: 'attack', targeting: 'all',
    power: 2.3, cooldown: 14.5, range: 0, icon: 'light', desc: 'A sunrise turned to fire. Deals 230% Light damage to all foes.', pool: true,
  },
  {
    id: 'leviathan_wake', name: 'Leviathan Wake', class: 'sword', element: 'water', rarity: 'legendary', type: 'attack', targeting: 'all',
    power: 2.25, cooldown: 14, range: 0, icon: 'waves', desc: 'The sea rises with your blade. Deals 225% Water damage to all foes.', pool: true,
  },
  {
    id: 'eternal_pyre', name: 'Eternal Pyre', class: 'staff', element: 'fire', rarity: 'legendary', type: 'attack', targeting: 'all',
    power: 2.3, cooldown: 14.5, range: 0, icon: 'flame', desc: 'A flame that never dies. Deals 230% Fire damage to all foes.', pool: true,
  },
  {
    id: 'dawnroot_bloom', name: 'Dawnroot Bloom', class: 'staff', element: 'earth', rarity: 'legendary', type: 'heal', targeting: 'all',
    power: 1.4, cooldown: 13, range: 0, icon: 'tree', desc: 'The world tree flowers. Restores a large amount of HP to every ally.', pool: true,
  },

  // ---------- Vanguard job skills (Sword · Tier 2 · Lv 6) ----------
  {
    id: 'bastion_crash', name: 'Bastion Crash', class: 'sword', element: 'earth', rarity: 'rare', type: 'attack', targeting: 'single',
    power: 1.85, cooldown: 5.4, range: 2, icon: 'shield', desc: 'A ramming blow behind your guard. Deals 185% Earth damage and stuns the target for 0.8 seconds.', pool: true, stun: 0.8, job: 'vanguard',
  },
  {
    id: 'ember_riposte', name: 'Ember Riposte', class: 'sword', element: 'fire', rarity: 'rare', type: 'attack', targeting: 'single',
    power: 1.95, cooldown: 5.6, range: 2, icon: 'flame', desc: 'A counter wreathed in sparks. Deals 195% Fire damage to one foe within 2 tiles.', pool: true, job: 'vanguard',
  },
  {
    id: 'tidecleave', name: 'Tidecleave', class: 'sword', element: 'water', rarity: 'rare', type: 'attack', targeting: 'aoe',
    power: 1.4, cooldown: 6.2, range: 2, icon: 'drop', desc: 'A broad stroke that rolls like surf. Deals 140% Water damage to a foe and adjacent foes.', pool: true, job: 'vanguard',
  },
  {
    id: 'gale_bulwark', name: 'Gale Bulwark', class: 'sword', element: 'wind', rarity: 'rare', type: 'buff', targeting: 'single',
    power: 1, cooldown: 12, range: 0, icon: 'wind', desc: 'A circling wind shields your advance. Raises your ATK by 26% for 7 seconds.', pool: true, buffAtk: 0.26, buffDur: 7, job: 'vanguard',
  },
  {
    id: 'sunlit_parry', name: 'Sunlit Parry', class: 'sword', element: 'light', rarity: 'epic', type: 'shield', targeting: 'single',
    power: 1.5, cooldown: 11, range: 0, icon: 'light', desc: 'You catch the blow and answer with light. Grants a strong shield.', pool: true, job: 'vanguard',
  },
  {
    id: 'umbral_charge', name: 'Umbral Charge', class: 'sword', element: 'dark', rarity: 'epic', type: 'attack', targeting: 'chain',
    power: 1.6, cooldown: 7.6, range: 2, icon: 'dark', desc: 'A shadow dash through the ranks. Hits 3 foes for 160% Dark damage.', pool: true, hits: 3, job: 'vanguard',
  },

  // ---------- Bladeborn job skills (Sword · Tier 3 · Lv 11) ----------
  {
    id: 'ashen_cleave', name: 'Ashen Cleave', class: 'sword', element: 'fire', rarity: 'epic', type: 'attack', targeting: 'aoe',
    power: 2.0, cooldown: 8, range: 2, icon: 'flame', desc: 'A burning arc that leaves only ash. Deals 200% Fire damage to a foe and adjacent foes and stuns them for 0.9 seconds.', pool: true, stun: 0.9, job: 'bladeborn',
  },
  {
    id: 'riptide_lunge', name: 'Riptide Lunge', class: 'sword', element: 'water', rarity: 'epic', type: 'attack', targeting: 'single',
    power: 3.0, cooldown: 7.4, range: 2, icon: 'drop', desc: 'A surging thrust that drags the target under. Deals 300% Water damage and stuns for 1 second.', pool: true, stun: 1, job: 'bladeborn',
  },
  {
    id: 'zephyr_flurry', name: 'Zephyr Flurry', class: 'sword', element: 'wind', rarity: 'epic', type: 'attack', targeting: 'chain',
    power: 1.7, cooldown: 7.2, range: 2, icon: 'wind', desc: 'A blur of cutting wind. Hits 3 foes for 170% Wind damage.', pool: true, hits: 3, job: 'bladeborn',
  },
  {
    id: 'terra_sunder', name: 'Terra Sunder', class: 'sword', element: 'earth', rarity: 'epic', type: 'attack', targeting: 'aoe',
    power: 2.05, cooldown: 8.4, range: 2, icon: 'mountain', desc: 'One blow splits the stone. Deals 205% Earth damage to a foe and adjacent foes and stuns them for 0.8 seconds.', pool: true, stun: 0.8, job: 'bladeborn',
  },
  {
    id: 'radiant_verdict', name: 'Radiant Verdict', class: 'sword', element: 'light', rarity: 'legendary', type: 'attack', targeting: 'single',
    power: 4.4, cooldown: 10.5, range: 2, icon: 'light', desc: 'A judge\'s blade of pure daylight. Deals 440% Light damage to one foe within 2 tiles.', pool: true, job: 'bladeborn',
  },
  {
    id: 'nightfall_reaver', name: 'Nightfall Reaver', class: 'sword', element: 'dark', rarity: 'legendary', type: 'attack', targeting: 'all',
    power: 2.1, cooldown: 14.5, range: 0, icon: 'dark', desc: 'The last light dies on your edge. Deals 210% Dark damage to all foes.', pool: true, job: 'bladeborn',
  },

  // ---------- Invoker job skills (Staff · Tier 2 · Lv 6) ----------
  {
    id: 'cinder_seal', name: 'Cinder Seal', class: 'staff', element: 'fire', rarity: 'rare', type: 'attack', targeting: 'aoe',
    power: 1.45, cooldown: 6.2, range: 5, icon: 'flame', desc: 'A burning glyph detonates. Deals 145% Fire damage to a foe and adjacent foes.', pool: true, job: 'invoker',
  },
  {
    id: 'tide_lash', name: 'Tide Lash', class: 'staff', element: 'water', rarity: 'rare', type: 'attack', targeting: 'chain',
    power: 1.3, cooldown: 6, range: 5, icon: 'drop', desc: 'A whip of seawater arcs between foes. Hits 3 foes for 130% Water damage.', pool: true, hits: 3, job: 'invoker',
  },
  {
    id: 'squall_lance', name: 'Squall Lance', class: 'staff', element: 'wind', rarity: 'rare', type: 'attack', targeting: 'single',
    power: 2.15, cooldown: 5.4, range: 5, icon: 'wind', desc: 'A spear of compressed storm. Deals 215% Wind damage to one foe within 5 tiles.', pool: true, job: 'invoker',
  },
  {
    id: 'shale_ward', name: 'Shale Ward', class: 'staff', element: 'earth', rarity: 'rare', type: 'shield', targeting: 'single',
    power: 1.35, cooldown: 11, range: 0, icon: 'mountain', desc: 'Layered stone plates circle you and absorb damage.', pool: true, job: 'invoker',
  },
  {
    id: 'glimmer_mend', name: 'Glimmer Mend', class: 'staff', element: 'light', rarity: 'rare', type: 'heal', targeting: 'single',
    power: 1.65, cooldown: 8, range: 0, icon: 'heal', desc: 'A shimmer of light closes wounds. Restores a large amount of HP to the most wounded ally.', pool: true, job: 'invoker',
  },
  {
    id: 'gloam_hex', name: 'Gloam Hex', class: 'staff', element: 'dark', rarity: 'epic', type: 'attack', targeting: 'single',
    power: 2.9, cooldown: 7.2, range: 5, icon: 'dark', desc: 'A curse of gathering dusk. Deals 290% Dark damage and stuns for 1 second.', pool: true, stun: 1, job: 'invoker',
  },

  // ---------- Stormcaller job skills (Staff · Tier 3 · Lv 11) ----------
  {
    id: 'pyre_bloom', name: 'Pyre Bloom', class: 'staff', element: 'fire', rarity: 'epic', type: 'attack', targeting: 'aoe',
    power: 2.15, cooldown: 8.6, range: 5, icon: 'flame', desc: 'A flower of fire bursts open. Deals 215% Fire damage to a foe and adjacent foes.', pool: true, job: 'stormcaller',
  },
  {
    id: 'glacier_crown', name: 'Glacier Crown', class: 'staff', element: 'water', rarity: 'epic', type: 'attack', targeting: 'all',
    power: 1.25, cooldown: 10, range: 0, icon: 'frost', desc: 'A crown of ice closes on every foe. Deals 125% Water damage to all foes and stuns them for 1 second.', pool: true, stun: 1, job: 'stormcaller',
  },
  {
    id: 'tempest_choir', name: 'Tempest Choir', class: 'staff', element: 'wind', rarity: 'epic', type: 'attack', targeting: 'chain',
    power: 1.75, cooldown: 7.6, range: 5, icon: 'bolt', desc: 'Voices ride the thunder. Hits 4 foes for 175% Wind damage.', pool: true, hits: 4, job: 'stormcaller',
  },
  {
    id: 'geode_spire', name: 'Geode Spire', class: 'staff', element: 'earth', rarity: 'epic', type: 'attack', targeting: 'aoe',
    power: 2.1, cooldown: 8.4, range: 5, icon: 'mountain', desc: 'Crystal pillars erupt under a foe. Deals 210% Earth damage to a foe and adjacent foes and stuns them for 0.7 seconds.', pool: true, stun: 0.7, job: 'stormcaller',
  },
  {
    id: 'seraphic_dawn', name: 'Seraphic Dawn', class: 'staff', element: 'light', rarity: 'legendary', type: 'heal', targeting: 'all',
    power: 1.25, cooldown: 12, range: 0, icon: 'light', desc: 'A chorus of first light. Restores a large amount of HP to every ally.', pool: true, job: 'stormcaller',
  },
  {
    id: 'nether_eclipse', name: 'Nether Eclipse', class: 'staff', element: 'dark', rarity: 'legendary', type: 'attack', targeting: 'all',
    power: 2.05, cooldown: 14, range: 0, icon: 'dark', desc: 'A black sun swallows the field. Deals 205% Dark damage to all foes.', pool: true, job: 'stormcaller',
  },
];

export const SKILL_MAP: Record<string, SkillDef> = Object.fromEntries(SKILLS.map((s) => [s.id, s]));

// ---------------------------------------------------------------------------
// Passive skills
// ---------------------------------------------------------------------------

/** Passive stat bonuses. Values are fractions (0.06 = +6% ATK/HP/DEF, +6 CRIT points, or -6% cooldown). */
export const PASSIVES: PassiveDef[] = [
  {
    id: 'keen_edge', name: 'Keen Edge', rarity: 'common', element: 'fire', icon: 'sword',
    desc: 'A honed killing instinct. Raises ATK.',
    stats: { atk: { base: 0.06, perLevel: 0.0035 } },
  },
  {
    id: 'oakheart', name: 'Oakheart', rarity: 'common', element: 'earth', icon: 'tree',
    desc: 'Deep roots steady your breath. Raises max HP.',
    stats: { hp: { base: 0.08, perLevel: 0.0045 } },
  },
  {
    id: 'stoneskin_oath', name: 'Stoneskin Oath', rarity: 'common', element: 'earth', icon: 'mountain',
    desc: 'An oath carved in bedrock. Raises DEF.',
    stats: { def: { base: 0.1, perLevel: 0.005 } },
  },
  {
    id: 'hawk_eye', name: 'Hawk Eye', rarity: 'rare', element: 'wind', icon: 'compass',
    desc: 'You read every opening. Raises crit chance.',
    stats: { crit: { base: 0.035, perLevel: 0.001 } },
  },
  {
    id: 'quick_breath', name: 'Quick Breath', rarity: 'rare', element: 'wind', icon: 'clock',
    desc: 'A calm rhythm between casts. Shortens skill cooldowns.',
    stats: { cooldown: { base: 0.04, perLevel: 0.0015 } },
  },
  {
    id: 'duelists_pride', name: "Duelist's Pride", rarity: 'rare', element: 'fire', icon: 'bolt',
    desc: 'You fight best one step ahead. Raises ATK and crit chance.',
    stats: { atk: { base: 0.05, perLevel: 0.0025 }, crit: { base: 0.02, perLevel: 0.0006 } },
  },
  {
    id: 'titan_blood', name: 'Titan Blood', rarity: 'rare', element: 'earth', icon: 'armor',
    desc: 'Old giant blood runs in your veins. Raises max HP and DEF.',
    stats: { hp: { base: 0.06, perLevel: 0.003 }, def: { base: 0.07, perLevel: 0.0035 } },
  },
  {
    id: 'clockwork_mind', name: 'Clockwork Mind', rarity: 'epic', element: 'light', icon: 'auto',
    desc: 'Every spell ticks like a gear. Shortens cooldowns and raises ATK.',
    stats: { cooldown: { base: 0.03, perLevel: 0.001 }, atk: { base: 0.04, perLevel: 0.002 } },
  },
  {
    id: 'hunters_focus', name: "Hunter's Focus", rarity: 'epic', element: 'wind', icon: 'sparkle',
    desc: 'One clean shot is all you need. Raises crit chance and shortens cooldowns.',
    stats: { crit: { base: 0.03, perLevel: 0.0008 }, cooldown: { base: 0.025, perLevel: 0.0008 } },
  },
  {
    id: 'dawn_blessing', name: 'Dawn Blessing', rarity: 'legendary', element: 'light', icon: 'star',
    desc: 'First light guards and guides you. Raises ATK, max HP and DEF.',
    stats: {
      atk: { base: 0.05, perLevel: 0.003 },
      hp: { base: 0.06, perLevel: 0.0035 },
      def: { base: 0.06, perLevel: 0.0035 },
    },
  },

  // ---------- Advanced job passives (unlock with their job) ----------
  {
    id: 'vanguard_oath', name: 'Vanguard Oath', rarity: 'epic', element: 'earth', icon: 'shield', job: 'vanguard',
    desc: 'A shieldwall vow. Raises ATK and DEF.',
    stats: { atk: { base: 0.05, perLevel: 0.0025 }, def: { base: 0.08, perLevel: 0.004 } },
  },
  {
    id: 'bladeborn_edge', name: 'Bladeborn Edge', rarity: 'legendary', element: 'fire', icon: 'sword', job: 'bladeborn',
    desc: 'A blade honed past mortal limits. Raises ATK and crit chance.',
    stats: { atk: { base: 0.07, perLevel: 0.0035 }, crit: { base: 0.03, perLevel: 0.001 } },
  },
  {
    id: 'invoker_surge', name: 'Invoker Surge', rarity: 'epic', element: 'light', icon: 'sparkle', job: 'invoker',
    desc: 'Raw mana flows without pause. Raises ATK and shortens cooldowns.',
    stats: { atk: { base: 0.05, perLevel: 0.0025 }, cooldown: { base: 0.03, perLevel: 0.001 } },
  },
  {
    id: 'stormcaller_flow', name: 'Stormcaller Flow', rarity: 'legendary', element: 'wind', icon: 'bolt', job: 'stormcaller',
    desc: 'You move with the tempest. Raises ATK and crit chance, and shortens cooldowns.',
    stats: {
      atk: { base: 0.06, perLevel: 0.003 },
      crit: { base: 0.025, perLevel: 0.0008 },
      cooldown: { base: 0.02, perLevel: 0.0006 },
    },
  },
];

export const PASSIVE_MAP: Record<string, PassiveDef> = Object.fromEntries(PASSIVES.map((p) => [p.id, p]));

/** Safe passive lookup. Rejects unknown ids and prototype keys such as "constructor". */
export function getPassive(id: unknown): PassiveDef | undefined {
  if (typeof id !== 'string' || !Object.prototype.hasOwnProperty.call(PASSIVE_MAP, id)) return undefined;
  return PASSIVE_MAP[id];
}

export const PASSIVE_STATS: PassiveStat[] = ['atk', 'hp', 'def', 'crit', 'cooldown'];

export const PASSIVE_STAT_INFO: Record<PassiveStat, { name: string; icon: 'sword' | 'heal' | 'shield' | 'bolt' | 'clock' }> = {
  atk: { name: 'ATK', icon: 'sword' },
  hp: { name: 'HP', icon: 'heal' },
  def: { name: 'DEF', icon: 'shield' },
  crit: { name: 'CRIT', icon: 'bolt' },
  cooldown: { name: 'Cooldown', icon: 'clock' },
};

/** Bonus for one stat at a hero level. Returns a fraction (see PassiveDef.stats). */
export function passiveStatValue(def: PassiveDef, stat: PassiveStat, heroLevel: number): number {
  const s = def.stats[stat];
  if (!s) return 0;
  const lv = Math.max(1, Math.floor(heroLevel));
  return s.base + s.perLevel * (lv - 1);
}

/** All stat bonuses of one passive at a hero level, as fractions. */
export function passiveStatsAt(def: PassiveDef, heroLevel: number): Partial<Record<PassiveStat, number>> {
  const out: Partial<Record<PassiveStat, number>> = {};
  for (const stat of PASSIVE_STATS) {
    if (def.stats[stat]) out[stat] = passiveStatValue(def, stat, heroLevel);
  }
  return out;
}

export function formatPassiveStat(stat: PassiveStat, value: number): string {
  const pct = (value * 100).toFixed(1);
  if (stat === 'crit') return `+${pct}% CRIT`;
  if (stat === 'cooldown') return `-${pct}% Cooldown`;
  return `+${pct}% ${PASSIVE_STAT_INFO[stat].name}`;
}

/** Short text of a passive's bonuses at a hero level, e.g. "+6.4% ATK · +2.1% CRIT". */
export function passiveSummary(def: PassiveDef, heroLevel: number): string {
  return PASSIVE_STATS.filter((s) => !!def.stats[s])
    .map((s) => formatPassiveStat(s, passiveStatValue(def, s, heroLevel)))
    .join(' · ');
}

export const GACHA_POOL: SkillDef[] = SKILLS.filter((s) => s.pool);

export const STARTER_SKILLS = ['slash', 'spirit_bolt', 'mend', 'guard_stance'];

// ---------------------------------------------------------------------------
// Advanced jobs
// ---------------------------------------------------------------------------

/** Two advanced job tiers per base class. Summon unlocks a job when the active base class meets its level gate. */
export const JOBS: JobDef[] = [
  {
    id: 'vanguard', name: 'Vanguard', title: 'Shieldbreaker', baseClass: 'sword', tier: 2, unlockLevel: 6,
    element: 'earth', icon: 'shield',
    desc: 'A front-line Warrior who holds the line and cracks armor. Unlocking Vanguard grants its passive and 6 job skills.',
    passiveId: 'vanguard_oath',
    skillIds: ['bastion_crash', 'ember_riposte', 'tidecleave', 'gale_bulwark', 'sunlit_parry', 'umbral_charge'],
  },
  {
    id: 'bladeborn', name: 'Bladeborn', title: 'Blade Ascendant', baseClass: 'sword', tier: 3, unlockLevel: 11,
    element: 'fire', icon: 'sword', requires: 'vanguard',
    desc: 'A master of every edge who turns one blade into a storm. Advance from Vanguard. Unlocking Bladeborn grants its passive and 6 job skills.',
    passiveId: 'bladeborn_edge',
    skillIds: ['ashen_cleave', 'riptide_lunge', 'zephyr_flurry', 'terra_sunder', 'radiant_verdict', 'nightfall_reaver'],
  },
  {
    id: 'invoker', name: 'Invoker', title: 'Elemental Channeler', baseClass: 'staff', tier: 2, unlockLevel: 6,
    element: 'light', icon: 'sparkle',
    desc: 'A Mage who bends every element through one focus. Unlocking Invoker grants its passive and 6 job skills.',
    passiveId: 'invoker_surge',
    skillIds: ['cinder_seal', 'tide_lash', 'squall_lance', 'shale_ward', 'glimmer_mend', 'gloam_hex'],
  },
  {
    id: 'stormcaller', name: 'Stormcaller', title: 'Tempest Sage', baseClass: 'staff', tier: 3, unlockLevel: 11,
    element: 'wind', icon: 'bolt', requires: 'invoker',
    desc: 'A Mage who commands the sky and the storm beneath it. Advance from Invoker. Unlocking Stormcaller grants its passive and 6 job skills.',
    passiveId: 'stormcaller_flow',
    skillIds: ['pyre_bloom', 'glacier_crown', 'tempest_choir', 'geode_spire', 'seraphic_dawn', 'nether_eclipse'],
  },
];

export const JOB_MAP: Record<string, JobDef> = Object.fromEntries(JOBS.map((j) => [j.id, j]));

/** Safe job lookup. Rejects unknown ids and prototype keys such as "constructor". */
export function getJob(id: unknown): JobDef | undefined {
  if (typeof id !== 'string' || !Object.prototype.hasOwnProperty.call(JOB_MAP, id)) return undefined;
  return JOB_MAP[id];
}

/** Skill definitions granted by a job, in job order. */
export function jobSkills(job: JobDef): SkillDef[] {
  return job.skillIds.map((id) => SKILL_MAP[id]).filter((s): s is SkillDef => !!s);
}

/** Passive definition granted by a job. */
export function jobPassive(job: JobDef): PassiveDef | undefined {
  return getPassive(job.passiveId);
}

export function skillTypeLabel(t: SkillType, targeting: Targeting): string {
  if (t === 'heal') return targeting === 'all' ? 'Heal · Party' : 'Heal';
  if (t === 'shield') return 'Shield';
  if (t === 'buff') return 'Buff';
  if (targeting === 'all') return 'Attack · All foes';
  if (targeting === 'aoe') return 'Attack · Area';
  if (targeting === 'chain') return 'Attack · Chain';
  return 'Attack · Single';
}

export const HERO_ULT = {
  sword: {
    name: 'Sunbreaker',
    icon: 'light' as const,
    element: 'light' as Element,
    power: 2.6,
    desc: 'Deals 260% Light damage to all foes and grants you a shield for 20% of your max HP.',
  },
  staff: {
    name: 'Celestial Verdict',
    icon: 'star' as const,
    element: 'light' as Element,
    power: 2.45,
    desc: 'Deals 245% Light damage to all foes and restores 20% max HP to every ally.',
  },
};

export const HERO_BASIC: Record<'sword' | 'staff', { name: string; icon: 'sword' | 'sparkle'; power: number; range: number; desc: string }> = {
  sword: { name: 'Blade Strike', icon: 'sword', power: 1.0, range: 1, desc: 'Melee strike. Hits an adjacent foe for 100% ATK.' },
  staff: { name: 'Arcane Bolt', icon: 'sparkle', power: 0.95, range: 3, desc: 'Ranged bolt. Hits a foe within 3 tiles for 95% ATK.' },
};
