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
- **2D painted world exploration**: Walk four regions — Verdantglade, Cinder Ridge, Aqualis and
  Loong Haven — on a floating-island diorama drawn on a 2D canvas with chibi sprites and a follow
  camera. Each region has a hidden fog of war, treasure chests, dig spots, a Goddess Statue, a
  recruitable companion and a region Hieromon boss. Tap the ground, drag the joystick, or use
  WASD / arrow keys to move. Drag on the scene to pan the camera, and tap a foe to walk up and
  fight. Clearing a boss opens a portal and unlocks the next region.
- **2D auto-battles**: 8×5 grid fights with your hero and up to two companions, shown on a painted
  stone courtyard with 2D sprites and skill effects. Tap skills (keys 1–4) or the ultimate
  (Q / Space) to cast early, toggle auto-skills, pause (P) and pick ×1 / ×2 / ×3 speed. Normal
  stages can auto-repeat.
- **Dual-class hero**: Switch between Warrior (sword) and Mage (staff) at any time.
  The class sets your basic attack and ultimate; both Sword and Staff skills can be equipped.
- **4 advanced jobs**: Each base class has two advanced job tiers. Warrior: **Vanguard**
  (Tier 2, Lv 6) then **Bladeborn** (Tier 3, Lv 11). Mage: **Invoker** (Tier 2, Lv 6) then
  **Stormcaller** (Tier 3, Lv 11). Unlock a job in Summon, or with any summon pull, once the
  active base class reaches the needed level; Tier 3 also needs the Tier 2 job first. Each
  job grants its own passive and 6 job skills. Hero shows your current job tier.
- **Skill loadout and gacha**: 84 skills across both classes and all six elements, with 80
  skills in the summon pool. Four slots unlock at Lv 1, 2, 5 and 9. Slots keep their level,
  so a new skill inherits the slot level. Summon for 100 Dawnium (×1) or 900 (×10).
  Rates: Common 69%, Rare 22%, Epic 8%, Legendary 1%.
  Pity: Rare within 10, Epic within 30, Legendary within 70. Duplicates refund Dawnium.
- **Gear**: Weapon, helm, armor, boots and off-hand (Lv 8). Enhance to +15 with gold and
  Refine Ore, equip from the bag, compare stats, or salvage spare gear.
- **Idle and offline gains**: Gold, XP and Dawnium gather while you play and while you are away,
  stored up to 12 hours. A Traveling Merchant visits after 10+ minutes away with three gear
  offers and a free gift. Goddess Statues add +8% idle gains and +3% to all stats each.
  World discovery adds up to +30% to all stats.

## Tech

Vite 6, React 18, TypeScript. The world, battle arena, chibi characters, monsters, props and
effects are drawn at runtime on HTML canvas with 2D paths and gradients — no 3D engine and no
external models. Story illustrations live in `public/art/`. Fonts are bundled
(`@fontsource/cinzel`, `@fontsource/nunito`). All icons are inline SVG. Game logic lives in
`src/game/`, 2D views and art in `src/two/`, screens in `src/screens/`.
