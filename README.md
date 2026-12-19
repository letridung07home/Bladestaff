# Bladestaff — A Sword x Staff Replica

A fan-made, single-player browser replica of Boltray Games' idle RPG **Sword x Staff**.
Not affiliated with Boltray Games.

## Run

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # typecheck + production build into dist/
npm test         # headless checks: maps, gacha pity, gear, battle balance
```

Progress saves automatically in the browser (`localStorage` key `bladestaff_save_v1`).

## What is in the game

- **Story start**: Aria and Lyra, the Sword and Staff Twins, pull you into Kanstein.
- **3D world exploration**: Walk four regions — Verdantglade, Cinder Ridge, Aqualis and Loong Haven —
  in a real-time 3D scene (three.js) with a follow camera. Each region has a hidden fog of war,
  treasure chests, dig spots, a Goddess Statue, a recruitable companion and a region Hieromon boss.
  Tap the ground, drag the joystick, or use WASD / arrow keys to move. Drag on the scene to turn
  the camera, and tap a foe to walk up and fight. Clearing a boss opens a portal and unlocks the
  next region.
- **3D auto-battles**: 8×5 grid fights with your hero and up to two companions, shown in a 3D arena.
  Tap skills (keys 1–4) or the ultimate (Q / Space) to cast early, toggle auto-skills,
  pause (P) and pick ×1 / ×2 / ×3 speed. Normal stages can auto-repeat.
- **Dual-class hero**: Switch between Warrior (sword) and Mage (staff) at any time.
  The class sets your basic attack and ultimate; both Sword and Staff skills can be equipped.
- **Skill loadout and gacha**: Four slots unlock at Lv 1, 2, 5 and 9. Slots keep their level,
  so a new skill inherits the slot level. Summon 35 skills (31 in the pool) for 100 Dawnium
  (×1) or 900 (×10). Rates: Common 69%, Rare 22%, Epic 8%, Legendary 1%.
  Pity: Rare within 10, Epic within 30, Legendary within 70. Duplicates refund Dawnium.
- **Gear**: Weapon, helm, armor, boots and off-hand (Lv 8). Enhance to +15 with gold and
  Refine Ore, equip from the bag, compare stats, or salvage spare gear.
- **Idle and offline gains**: Gold, XP and Dawnium gather while you play and while you are away,
  stored up to 12 hours. A Traveling Merchant visits after 10+ minutes away with three gear
  offers and a free gift. Goddess Statues add +8% idle gains and +3% to all stats each.
  World discovery adds up to +30% to all stats.

## Tech

Vite 6, React 18, TypeScript, three.js (3D scene, characters and props are low-poly primitives;
no external 3D models or textures). Fonts are bundled (`@fontsource/cinzel`, `@fontsource/nunito`).
All icons are inline SVG. Game logic lives in `src/game/`, 3D views in `src/three/`, screens in
`src/screens/`.
