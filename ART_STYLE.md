# Bladestaff Art Style Guide

Bladestaff is an original, fan-made, single-player browser replica inspired by *Sword x Staff* (SxS). It is not affiliated with Boltray Games. This guide is the art rule set for the replica. Read it with [`docs/SXS_REFERENCE.md`](docs/SXS_REFERENCE.md). That file holds the SxS screen analysis, the 10 Do / 10 Do Not rules, the systems we copy or skip, and the resolved decisions. If this guide and the reference disagree, the reference wins.

**Do not copy, trace, or download SxS characters, logos, wordmarks, UI frames, icons, screenshots, or text.** SxS is a reference for structure and visual grammar only. All Bladestaff art and names must be original. Use the original name map in `docs/SXS_REFERENCE.md` §5.8 in every art label, banner, and UI string.

## 1. Core look

Bladestaff uses bright anime fantasy storybook art with **two art modes in one world**:

- **Key art and character panels:** full-proportion anime, about 6–7 heads tall. Clean deep-plum/navy lineart, large expressive eyes with two catchlights, clear silhouette, two-tone cel shading, and a warm rim light.
- **In-world, battle, home, and class-card sprites:** chibi, 2–2.5 heads tall. The head is 45–50% of total height. Short body, chunky hands and boots, oversized weapon or staff. Large eyes that read at 360 px.
- **Scenery:** 2D painterly anime fantasy. Bright, saturated jewel tones, layered depth, a strong landmark, and clear walkable or fightable space. Never photoreal, never a 3D render, never flat vector-only.
- **World:** a top-down painted overworld. Our floating-island diorama is an original variant. Keep the top-down read, region colors, and a strong landmark.
- **Battle:** an isometric (tilted top-down) stone courtyard with clear diamond tiles, pillars, banners, flowers, and a region centerpiece behind the wall. No flat checkerboard.
- **Mood:** hopeful, adventurous, and warm. Bright sky and open space on title, world, and home. Tension comes from color and VFX in battle, not from gore or horror.

## 2. Surface and screen rules

**Two UI surfaces, in fixed roles:**

1. **Cream/gold menu surface.** Warm cream `#fffdf8` / `#fdf3e2`, thin gold/beige borders `#ecd2a2` / `#e5c98f`, rounded corners, soft warm shadow, and deep plum ink `#3b3352`. Use it for Hero, Summon, Home sheets, result cards, dialogs, and scrollable menu pages.
2. **Dark HUD surface.** Translucent navy/plum `rgba(22, 20, 48, 0.72)` to `rgba(42, 42, 74, 0.88)`, cream text `#fff8e8`, gold accent `#ffd36b`, and a thin gold rim. Use it only at the edges of live World, Battle, and Home scenes. Keep the center clear.

**Two full-bleed illustration treatments:**

3. **Title treatment.** Full-bleed bright illustration: cyan sky, white clouds, ivory-and-gold sanctuary, and a slate rock footer. The wordmark is white. Do not make the title a dark menu panel.
4. **Key art/banner treatment (optional).** Deep navy `#141a3e` / `#2c376e`, crystal cyan `#7be3ff`, white and gold. Use it for marketing banners, not everyday menus.

### Screen art at a glance

| Screen | Backdrop | UI surface | Must show | Must not show |
| --- | --- | --- | --- | --- |
| **Title** | Bright cyan sky, white clouds, original floating sanctuary, slate footer | White wordmark, round utility buttons, footer CTA | Original logo, one clear start action, Settings/Help | Copied SxS logo, dark menu wall, server list |
| **World** | Full-bleed top-down painted overworld or floating-island diorama | Dark translucent corner HUD on live scene; cream/gold map overlay | Hero card, minimap, quest tracker, 2–4 round controls | Chat, guild, events, shop, PvP markers |
| **Battle** | Isometric tiled courtyard in the region palette | Dark HUD at top and left; cream result card | Boss bar, hero + pet HP, 4 active medallions, auto/speed/pause | Joystick, dodge/parry, manual-cast buttons, paid or pass UI |
| **Hero** | Cream/ivory menu with character art and class cards | Cream/gold cards and tabs; gold primary CTA; lime-yellow only for class-swap confirm | 4 active + 4 passive slots, cast order 1–4, tier path, companions, pets, appearance | Hero-collector gacha, copied class portraits/names |
| **Summon** | Cream/white menu with original orb or altar centerpiece | Cream cards, gold frames, yellow draw button | Skill and Pet banner tabs, earned currency chips, rates/pity, ×1/×10 | Paid/premium banner, relic gacha, shop, VIP, pass, FOMO timer |
| **Home** | Full-bleed isometric cutaway home or camp | Dark corner HUD; cream/gold sheets | Bed, cart, Beacon Statues, merchant, pet nook; Claim/Upgrade pills | Shop, event, VIP, guild, chat icons |

Change the UI label from `Idle` to `Home` and keep it as the fifth tab. The internal code route may stay `idle`. See `docs/SXS_REFERENCE.md` §7.

## 3. Palette

The canonical palette and full per-screen samples are in `docs/SXS_REFERENCE.md` §2. This table keeps only the core art-production tokens; every hex must exist in that master palette.

| Role | Core tokens | Use |
| --- | --- | --- |
| Deep navy / key art | `#141a3e`, `#2c376e` | Key art, banners, deep shadows |
| Ink / lineart | `#2c2444`, `#3b3352` | Text, icons, outlines (never pure black) |
| Cream / parchment | `#fffdf8`, `#fdf3e2`, `#fffaf0`, `#ecd2a2`, `#e5c98f` | Menus, cards, sheets, borders |
| Gold / CTA | `#ffe391`, `#ffd36b`, `#ffd84d`, `#ffc957`, `#f2a233` | Primary buttons, borders, rewards, rarity |
| Special CTA | `#e8ff5a` | Lime-yellow class-swap confirm button only |
| Sky / water / crystal | `#62b8ff`, `#7be3ff` | Title sky, water, magic, crystal light |
| Life / nature | `#63c76b`, `#6fe7a9`, `#7fd46b` | Mossveil, healing, ally HP |
| Fire / ember | `#ff8057`, `#ffcb52`, `#c93a22` | Embercrag, fire skills, bosses |
| Rose / coral | `#ff7d8a`, `#e8556d` | Roofs, danger, Aria, warm highlights |
| HUD dark | `#2a2a4a` | Edge HUD panels, round controls |

**Rules**

- Use about 60% scene color, 30% cream or dark UI surface, and 10% accent.
- Gold marks reward and primary action. Yellow pills are the main action. Cream pills are secondary. Lime-yellow `#e8ff5a` is only for the class-swap confirm; Equip, Upgrade, Claim, and Summon use the normal gold/yellow primary.
- Crimson marks enemy HP or defeat. Green marks ally HP or healing. Violet and cyan mark magic.
- Do not use pure black or pure grey for UI. Lineart uses deep plum or navy.
- Every hex above is in the master palette in `docs/SXS_REFERENCE.md` §2. If art needs a new color, add it there first.

## 4. Typography

- **Display: Cinzel** (`@fontsource/cinzel`). Use it for the Bladestaff wordmark, screen titles, region names, banner titles, boss names, result titles, and "Blessing"/"Rewards" headers. Use title case or uppercase with slight letter spacing. Use white on sky and gold/ink on cream.
- **Body and UI: Nunito** (`@fontsource/nunito`). Use it for labels, stats, descriptions, buttons, numbers, tabs, and tooltips. Use weights 500–600 for paragraphs, 700–800 for labels, and 900 for numbers and primary button text.
- Do not add a third font family. No script, blackletter, comic, or monospace for UI.
- Minimum sizes: body 12 px; critical labels, costs, cooldowns, and skill names 11 px or larger on a 360 px phone. Never hide important state in 8–9 px grey text.
- Keep text out of busy illustration. If text sits over art, add a dark translucent scrim or a cream panel.

## 5. Icons

Use two icon tiers:

1. **Medallion icon.** Circular, 2–3 px gold or rarity/element rim, soft inner gradient, clear glyph or painted miniature. Use it for skills, pets, classes, gear, items, currencies, and rewards. Ready state gets a gold glow. Cooldown gets a dark ring or overlay. Locked state gets a lock glyph and a muted ring.
2. **HUD glyph.** Dark round disc with a thin gold rim and a simple cream/gold inline-SVG glyph. Use it for map, battle, auto, speed, pause, close, settings, compass, camera, nav, and other actions.

**Rules**

- All icons are inline SVG or original art. No emoji, no mixed icon packs, and no icons from an SxS screenshot.
- Elements and rarities use a colored ring or small badge, never a full card flood.
- Keep strong contrast on both cream and dark surfaces.
- Every icon-only button needs an accessible label. Do not use an icon-only control for the main action of a panel.

## 6. Buttons and controls

- **Primary:** gold/yellow pill or rounded rectangle (`#ffe391` → `#ffc957` → `#f2a233`), dark ink text, light top highlight, soft warm shadow. Use one primary button per panel.
- **Secondary:** cream/white pill (`#fffaf0`), gold/beige border, plum text, small shadow.
- **Utility:** circular dark disc (World/Battle/Home HUD), gold rim, cream icon. 44–56 px.
- **Special CTA (class-swap confirm only):** lime-yellow pill `#e8ff5a` with dark ink text. Use it only for the class-swap "Apply" confirm. Equip, Upgrade, Claim, and Summon use the gold/yellow primary.
- **Danger/destructive:** coral/red pill `#ff7d8a` → `#e8556d`, dark text. Use it only for reset or delete confirm.
- **Selected/active:** gold border and warm glow. Tabs use a cream card with a gold underline or pill. Never rely on color alone; add a check or badge.
- **Disabled:** desaturated, no glow, still readable. Show the reason (cost, level, or locked slot).
- **Tap targets:** at least 44 px on every phone layout. A pill button must state the action and the cost or result ("Summon ×10 · 900").
- **Shapes:** pill (fully rounded ends) for primary actions and chips; rounded rectangle (12–16 px radius) for cards and rows; circle for utility, HUD, and skill buttons. No sharp squares, no 3D bevels, and no glossy 2000s buttons.

## 7. Characters, classes, and pets

- **Key art and portraits:** full-proportion anime, 6–7 heads tall, two catchlights, clean lineart, cel shading, warm rim light. Give each character a distinct silhouette: hair shape, cape, shoulders, weapon, and signature color.
- **Chibi sprites:** 2–2.5 heads tall, head 45–50% of height, chunky boots and hands, big weapon or staff, readable at 360 px. Use them in world, battle, home, and class cards. Keep the same signature colors and silhouette cues as key art so both modes read as the same character.
- **Lineup:** keep the current Bladestaff cast. The six named characters are story Companions with passive bonuses; they do not fight in battles:
  - **Hero (Sword Warrior) — default preset:** chestnut hair, blue tunic with gold trim, red cape, dark trousers, broad sword with gold crossguard.
  - **Hero (Staff Mage) — default preset:** same chestnut hair, violet robe with gold trim, indigo cape, tall staff with a cyan-gold orb.
  - **Aria (Sword Twin):** long rose-pink ponytail, coral-red light armor, teal half-cape, bright saber.
  - **Lyra (Staff Twin):** long lavender hair, violet-and-gold robe, star-halo staff, calm smile.
  - **Sylph (Whisper of the Grove):** short mint hair with leaf ornament, cream-and-green leaf dress, blossom wand.
  - **Garrick (Bastion of Emberhold):** stocky, auburn beard, bronze-gold plate, round tower shield with sun emboss.
  - **Mizuki (Tidecaller of Tideharrow):** blue twin-tails, teal-and-indigo shrine robes, shell hairpins, water orb.
  - **Long (Heir of Bronze):** black hair, amber eyes, bronze-and-jade armor, dragon-horn crest, flame-edged blade.
- **Avatar creator parts:** the two hero bullets above are the default key-art preset. Build layered chibi parts for the free creator: body A/B, 6 skin tones, 6 hairstyles, 8 hair colors, 6 eye colors, 4 face presets, and 2 starter outfits (Sword tunic, Staff robe). Parts must share one pivot, head scale, and outline weight. The in-game chibi sprite and Hero portrait show the player's choices; key art and region banners use the default preset. No paid, event-only, or SxS-derived parts. Full option rules are in `docs/SXS_REFERENCE.md` §5.5.
- **Job tiers:** four tiers, 14 classes. Original paths and tier gates are in `docs/SXS_REFERENCE.md` §5.3: **Warrior** → Vanguard → Bladeborn → Sword Saint (melee damage); **Warrior** → Warden → Sentinel → Aegis Lord (tank); **Mage** → Invoker → Stormcaller → Star Sovereign (ranged damage); **Mage** → Oracle → Dreamweaver → Dawn Keeper (healer/damage-over-time). Tier 1 uses clean starter gear. Tier 2 adds the archetype tool (gauntlets, shield, spellbook, orb). Tier 3 adds stronger trim and a colored aura. Tier 4 adds a crown, cape, or glow and the most ornate weapon. Do not copy SxS class names, portraits, or class art.
- **Pets:** original small creatures with a strong, simple silhouette and one clear element or role color. Pets coexist with the six story Companions: Companions are passive and do not fight; only one combat pet fights in battle. Pet cards use the same medallion or portrait frames as heroes, with a different frame accent so players do not confuse pets with companions. Show the combat pet slot and four bond slots in Hero; slot shares, unlock level, and summon rules are in `docs/SXS_REFERENCE.md` §5.4 and §5.7. Do not copy SxS Fantomon designs.
- **Mobs:** slime (jelly blob), beast (wolf), treant (bark giant with canopy), golem (rock/forge construct), wisp (floating spirit), serpent (coiled naga), dragon (winged dragon), imp (horned trickster), bandit (masked raider). Bosses get a crown, aura ring, and extra ornament, never only a size change.
- **Poses:** idle breathing (2.2 s loop), walk bounce and leg swing, attack windup and swing/lunge, cast with raised staff or free hand and glow, hit recoil with white-red flash, death tilt and fade, victory hop with weapon raised. Every pose must read clearly in full auto-battle, where the player only watches and plans.

## 8. Region motifs

Use the original region names from `docs/SXS_REFERENCE.md` §5.8. Old SxS-derived names are not player-visible.

### Mossveil — Cradle of the Dawnroot

- Lush emerald forest, layered canopies, moss, ferns, white and gold wildflowers, drifting fireflies.
- The giant glowing **Dawnroot** world tree with golden sap light and a canopy that fills the sky.
- **Rootshade** village huts tucked between roots: timber walls, leaf-green and golden roofs, warm lit windows.
- Light: green-gold sunbeams, teal shadows, soft golden haze.
- Battle variant: ivory and moss tiles, green/gold banners, vine-wrapped pillars, Dawnroot centerpiece.

### Embercrag — Steel and Instinct

- Red and rust canyon rock, basalt columns, glowing lava rivers and cracks, forge smoke, drifting embers.
- **Emberhold** fortress gate: iron-bound timber, stone towers, braziers, banners in orange and deep violet.
- Light: orange sunset under a purple sky, hot lava glow from below, smoky amber rim light.
- Battle variant: rose and terracotta tiles, red/gold banners, basalt pillars, forge glow.

### Tideharrow — The Ocean Realm

- Deep-blue mist, mirror-like water, stepping-stone paths, reed beds, teal bioluminescence.
- Vermilion **torii gates**, curved shrine roofs, floating paper lanterns, drifting spirit lights, koi accents.
- Light: moonlit teal and cobalt, warm lantern points, silver mist.
- Battle variant: slate-blue tiles, coral/gold banners, torii gate, paper lanterns, and whale shadows overhead.

### Jadefall — Ruins of Bronze

- Weathered bronze and jade ruins, carved pillars, circular altars, broken bridges, floating islands on golden clouds.
- A long serpentine **bronze-and-jade dragon** coiling around a central ruin, with glowing jade eyes and a pearl.
- Light: clear cerulean sky, golden cloud banks, bronze glints, jade glow.
- Battle variant: sand and bronze tiles, jade/gold banners, bronze pillars, dragon centerpiece.

## 9. Image prompt templates

Use these templates for 2D illustration. Replace the bracketed parts. Never request text, letters, logos, UI, borders, or watermarks inside generated art. Add all text in HTML/CSS.

### A. Key art and character panels (full-proportion anime)

> Original bright high-fantasy anime illustration, full-proportion character about 6–7 heads tall, [SUBJECT AND ACTION], clean deep-plum lineart, crisp two-tone cel shading with warm golden rim light, large expressive eyes with two catchlights, saturated jewel colors, [SILHOUETTE, HAIR, OUTFIT, WEAPON]. [REGION/ENVIRONMENT DETAILS]. [COMPOSITION AND SAFE AREA]. Painterly 2D background with layered depth and a strong focal point, no text, no letters, no logo, no watermark, no UI, no border, no copied characters.

### B. Chibi sprites and class cards

> Original chibi anime fantasy illustration, 2–2.5 heads tall, head about 45–50% of total height, [SUBJECT AND ACTION], bold readable silhouette, large eyes, chunky hands and boots, oversized [WEAPON/STAFF], clean deep-plum lineart, crisp two-tone cel shading with warm rim light, saturated jewel colors, [REGION/FLAT COLOR BACKGROUND]. Clear focal point, no text, no letters, no logo, no watermark, no UI, no border, no copied characters.

### C. Environments and backdrops (no characters)

> Original painterly 2D anime fantasy environment, [REGION AND LANDMARK], bright saturated jewel tones, layered depth, clear [TOP-DOWN OVERWORLD / ISOMETRIC TILE COURTYARD / CUTAWAY HOME] layout, open center for gameplay or UI, warm sun or rim light, simplified shapes, no text, no letters, no logo, no watermark, no UI, no characters, no 3D render.

### Negative prompt line (append to every prompt)

> no text, no letters, no logo, no watermark, no UI, no frame, no photorealism, no 3D render, no extra fingers, no cropped heads, no copied characters, no copied logo, no gore, no pure black lineart.

## 10. Asset specs

- **Format:** WebP, quality 80–84, sRGB.
- **Title background:** 3:4 portrait, 900×1200. Bright sky and an original floating sanctuary. Dark lower 20% footer for the CTA. Upper-center logo safe area. No baked-in title.
- **Key art/banner:** 16:9, 1280×720. Deep navy, crystal light, and a dynamic original character group. Text-safe area on the left or lower third. No baked-in text.
- **Region banners:** 16:9, 960×540. Focal subject at center-right. The left side holds a soft light gradient and title copy.
- **Character key art/portraits:** 3:4, 540×720. Full-proportion anime, head and upper torso centered, warm background that matches the character's region.
- **Avatar creator parts:** 512×512 transparent layer sheets. Chibi body A/B, 6 hairstyles, 8 hair-color swatches, 6 eye-color swatches, 4 face presets, and 2 starter outfits, with shared pivot and head scale. The default key-art preset is the Hero look in §7. No text, no paid or event-only parts.
- **Class cards:** 3:4, 600×800. Chibi figure in a readable action pose on a flat class or region color.
- **Pet portraits:** 1:1, 512×512. Chibi creature centered on a soft color background. No text.
- **Skill/medallion art:** 256×256. Circle-safe composition. No text. Transparent or cream background.
- **Home cutaway:** 4:3, 960×720. Warm open-roof home or camp with five readable stations: bed, supply cart, Beacon Statues, vendor booth, and pet nook. The active pet rests at the pet nook.
- **Summon altar:** 4:3, 960×720. Glowing altar or glass orb with sword and staff sigils, no characters, clear center.
- **Hard limits:** every file ≤ 400 KB; total `public/art` ≤ 4 MB.

## 11. Systems scope for art

The system scope is owned by `docs/SXS_REFERENCE.md` §5–6. Do not restate or extend it here.

**Art effects**

- Build UI art for every copied system listed there: four active medallions with order numbers 1–4, four passive slots, the tier path, companion roster, pet combat + bond slots, character creation parts, and auto-battle controls.
- Do not draw shop, VIP, battle-pass, PvP ladder, guild, chat, paid-currency, or FOMO visuals. These belong to the skipped systems in `docs/SXS_REFERENCE.md` §6.
- Do not add "buy" buttons, price tags, countdowns, or premium locks. Every summon currency shown in art is earned in play.
- Resolved decisions are in `docs/SXS_REFERENCE.md` §5 and §7; the original name map is §5.8.

## 12. Art review gate

Before any art is accepted, check:

1. Is it original, with no SxS character, logo, UI, icon, or screenshot copied or traced?
2. Does it use the right art mode: full-proportion key art, chibi in-world/battle/home/class-card sprite, or painterly backdrop?
3. Does it follow the palette and the 60/30/10 balance, with no pure black UI and no rainbow clutter?
4. Does it use Cinzel-like display + Nunito-like UI, with readable type at 360 px?
5. Does it use medallion/glyph icons and pill/rounded/round buttons, with 44 px targets?
6. Does it avoid the skipped systems listed in `docs/SXS_REFERENCE.md` §6 and keep the center of play scenes clear?

If any answer is no, fix it before merge. The full 10 Do / 10 Do Not rules are in `docs/SXS_REFERENCE.md` §4.

## 13. Decisions that shape art

All decisions are owned by `docs/SXS_REFERENCE.md` §5 and indexed in §7. Follow them for skill slots, full auto-battle, class paths, Companions vs Pets, the avatar creator, Home naming, summon banners, and the original names in §5.8. Do not add art that contradicts those sections.
