# SxS Reference Pack

**Purpose.** This pack records what *Sword x Staff* (SxS) does on its main screens. It also locks which systems Bladestaff copies and which systems it skips. It is a design and art reference, not an asset source.

**Do not copy, trace, or download SxS art, logos, wordmarks, UI frames, icons, screenshots, character designs, or new text.** SxS is a reference for structure and visual grammar only. All Bladestaff art and names must be original. The build still uses some SxS-derived names; §5.8 gives the original name map that replaces them.

- **Game:** *Sword x Staff* by Boltray Games.
- **Positioning:** "Third Way RPG" — idle growth, a walkable world, and tactical auto-battle.
- **Platforms and launch:** iOS and Android; global launch on 19 May 2026.
- **Game type:** live-service idle RPG with gacha for skills, pets, and relics.
- **Research date:** 20 December 2026. SxS changes with patches and seasons. Re-check screens before a large art or UI pass.

**How to use this file**

- Sections 2–4 define the visual language, the six screens, and the Do / Do Not rules.
- Sections 5–6 lock the system scope and the original Bladestaff names.
- Section 7 answers the 10 design questions from SxS research. All 10 questions are settled.
- `ART_STYLE.md` must agree with this file. If the two files conflict, this file wins.
- Hex values and font names are close matches from screenshots, not official SxS brand values.
- The master palette in §2 and the system scope in §5–6 are the only canonical lists. `ART_STYLE.md` points back to them.

**Terms**

- **HUD:** the bars, counters, and small controls around the edge of a play screen.
- **Chibi:** a small anime style with a large head and short body, about 2–2.5 heads tall.
- **Medallion:** a round icon with a ring border, used for skills, items, classes, and currencies.
- **Isometric:** a tilted top-down view in which floor tiles look like diamonds.
- **Pill button:** a button with fully rounded ends.

---

## 1. What SxS is and what reviews say

SxS gives the player one custom avatar in the world of Kanstein. The player explores four core continents — Verdantglade, Cinder Ridge, Aqualis, and Loong Haven — clears fog, opens chests, befriends story companions, and fights Hieromon bosses. Aethyris is a legendary fifth land, and Originisle is the tutorial island [17][25]. Normal battles field the avatar plus one chosen combat Fantomon (pet); companions give passive bonuses [20][22]. Battles are automatic. The player wins by planning skills, passives, cast order, class path, gear, and pets before the fight. Idle systems keep resources and levels moving while the player is away [1][2][5][8].

### Review signals

| Signal | What the sources say | What it means for Bladestaff |
| --- | --- | --- |
| Strength: real world | The map is a real feature, not a menu backdrop. Regions have distinct looks and secrets. Exploration feeds idle growth through Goddess Statues. | Keep a walkable world with clear regional identity and useful discovery. |
| Strength: build depth | Two base classes branch into many skills. Players mix 4 active and 4 passive skills and change cast order. Class changes exist. | Keep 4 + 4 skills, cast order, job tiers, and one avatar. |
| Strength: idle growth | Resources, levels, and merchant stock continue while offline. | Keep offline storage and return rewards. |
| Strength: production | Reviews praise the clean anime look, distinct silhouettes, bright saturated colors, and readable cooldowns and HP bars. | Keep high-contrast UI and two-mode anime art. |
| Weakness: dense menus | Reviewers say the economy, currencies, and stacked systems are hard to read on a small screen. | Limit the HUD and remove skipped systems. |
| Weakness: timers and monetization | Stamina, refine ore, a paid-only currency (Luminium), a monthly card, VIP, and a seasonal pass slow progress. | Use earned-only currencies and no paid tracks. |
| Weakness: PvP gap | PvP ladders reward spending. | Skip PvP. |
| Weakness: gacha odds | Skill banners have a 1% Legendary base rate, 7% Epic, 22% Rare, and 70% shards, with pity at 10 / 30 / 70 [19]. | Show rates and pity clearly. Use earned pulls only. |

**Editorial scores:** Wanderer 7/10 [6]. ScoredApps 6.3/10 [7]. Store scores were about 4.9 on iOS and 4.6–4.8 on Google Play at the times of those reviews [2][3][6][7]. Treat scores as signals, not as proof.

**Design lesson:** keep the walkable world, the 4 + 4 build, the class path, pets, character creation, idle growth, and full auto-battle. Remove the PvP, guild, paid-currency, and battle-pass layers that add clutter and pressure.

---

## 2. Shared visual language

SxS uses one anime fantasy world with two art modes:

1. **Full-proportion anime** in key art, hero art, store art, and class splash art. Characters are about 6–7 heads tall. The art has clean lineart, large expressive eyes, crisp two-tone shading, warm rim light, and saturated jewel colors.
2. **Chibi anime** in the live world, battle, home, and class cards. Characters have large heads, short bodies, big weapons, and very readable silhouettes at phone size.

The UI has two surfaces with fixed roles:

- **Cream and gold menu surface:** warm ivory panels, thin gold or beige borders, rounded corners, soft warm shadows, and deep plum/blue ink. Used in Hero, Summon, Home sheets, result cards, and dialogs.
- **Dark HUD surface:** translucent navy or plum rounded panels with cream text and gold accents. Used only at the edges of live World, Battle, and Home scenes. The center stays clear for play.

The title is its own surface. It is a bright cyan sky with white clouds, an ivory-and-gold citadel on a floating island, and a dark rock footer. Marketing key art is different: deep navy, crystal shards, cyan light, and white/gold accents [15][16].

### Master palette (approximate)

| Role | Hex values | Use |
| --- | --- | --- |
| Deep navy / key art | `#141a3e`, `#1f2a5c`, `#2c376e`, `#3b4b8f` | Key art, marketing banners, deep shadows |
| Ink / lineart | `#2c2444`, `#3b3352`, `#4a3f66` | Body text, icons, outlines (never pure black) |
| Cream / parchment | `#fffdf8`, `#fdf3e2`, `#f1e3cb`, `#ecd9ba`, `#ecd2a2`, `#e5c98f`, `#fff8e8`, `#fffaf0` | Menu cards, sheets, modals, borders, cream text on HUD, secondary buttons |
| Gold / primary | `#ffe391`, `#ffd36b`, `#ffd84d`, `#ffc957`, `#f2a233`, `#e3952b`, `#d98f2b`, `#9c5c0c` | Primary buttons, borders, rewards, rarity |
| Sky / water / crystal | `#62b8ff`, `#7be3ff`, `#bfe6f5`, `#2b6fb8`, `#e8f4ff` | Title sky, water, magic, crystal light |
| Violet / arcane | `#a78bfa`, `#7459ee`, `#5c41d6` | Arcane magic, rarity, class accents |
| Life / nature | `#6fe7a9`, `#7fd46b`, `#2fa574`, `#2f8f5a`, `#63c76b` | Mossveil, healing, ally HP |
| Fire / ember | `#ff8057`, `#ffcb52`, `#c93a22` | Embercrag, fire skills, bosses |
| Rose / coral | `#ff7d8a`, `#e8556d`, `#ffd7c2` | Aria, roofs, danger, warm highlights |
| HUD dark | `rgba(22, 20, 48, 0.72)`, `rgba(42, 42, 74, 0.88)`, `#2a2a4a` | Edge HUD panels and round controls |
| Special CTA | `#e8ff5a` | Lime-yellow class-swap confirm button only |

**Palette rule:** use about 60% scene color, 30% cream or dark UI surface, and 10% accent. Gold marks reward and primary action. Yellow pills are the main action. Cream pills are secondary. Lime-yellow `#e8ff5a` is only for the class-swap confirm button. Crimson marks enemy HP or defeat. Green marks ally HP or healing. Violet and cyan mark magic. This master palette is the single source for both docs. `ART_STYLE.md` may add production notes, but no new hex values.

### Type, icons, and buttons at a glance

| Element | SxS pattern | Closest match for Bladestaff |
| --- | --- | --- |
| Display type | Ornate high-contrast serif with pointed and swash details. White on sky or key art; dark plum or gold on cream. | Cinzel |
| UI type | Rounded humanist sans. Bold for labels and numbers. | Nunito |
| Medallion icon | Round icon with gold or rarity rim and a painterly glyph. | Inline SVG or original art in a gold/rarity ring |
| HUD icon | Dark round disc with thin gold rim and a simple cream glyph. | Inline SVG |
| Primary button | Yellow/gold pill or rounded rectangle with dark text, top highlight, and soft shadow. | Gold/yellow pill |
| Secondary button | White/cream pill with a thin warm border and dark text. | Cream pill |
| Utility button | Circular dark disc with gold rim. | 44–56 px circular button |
| Special button | Lime-yellow pill for the class-swap confirm. | Lime-yellow pill, class swap only |

Exact SxS font files are not confirmed from screenshots. Cinzel and Nunito are the approved stand-ins. No third family is allowed.

---

## 3. Screen reference

Each screen has the same five fields: **Layout in words**, **Main colors**, **Fonts**, **Icon style**, and **Button shapes**. These five fields describe what SxS shows. A short **Bladestaff adaptation** line follows each screen and lists our additions and omissions.

### 3.1 Title

**Evidence:** main-menu title capture [15]; official key art, launch trailer, and store images [2][4][16].

**Layout in words**

A full-bleed portrait illustration fills the screen. A bright cyan sky and white clouds sit behind an ivory-and-gold citadel on a floating island. Floating rock shards frame the scene. The white ornate wordmark sits in the upper-center. A tiny version label sits at top-left. A small server chip and a vertical stack of utility icons sit along the right edge. The icons cover settings, notices, mail, customer care, and similar services. A dark slate rock ledge fills the bottom 15–20% of the screen. "Tap to Play" sits centered on that ledge with small star ornaments. There is no large menu panel.

**Main colors**

- Sky cyan `#62b8ff` to pale cyan `#bfe6f5`.
- Cloud white `#fffdf4`; citadel ivory `#fff3d6`; sunlit gold `#ffd36b` and `#e0a33a`.
- Rock slate `#2f3854` and `#4b5670`.
- Utility discs `#3a2a1c` with a gold rim `#e0b04a`.
- Marketing key art adds deep navy `#141a3e` / `#2c376e` and crystal cyan `#7be3ff` [15][16].

**Fonts**

Ornate serif display for the wordmark. Small letterspaced sans for "Tap to Play" and utility labels. Closest match: Cinzel + Nunito.

**Icon style**

Utility icons are dark brown/charcoal discs with a thin gold ring and a simple cream glyph. The logo uses crest and flourish shapes; do not copy that mark. Use the same disc shape with original glyphs.

**Button shapes**

- Bottom text call-to-action ("Tap to Play").
- Circular utility buttons on the right edge.
- Small dark rounded pill for server or status text.
- Keep one clear start action. Do not add a large panel over the art.

**Bladestaff adaptation:** bright sky, an original floating sanctuary, and a dark footer. Use an original "Bladestaff" wordmark. Put Settings and Help in round buttons on the right. Put "Begin Adventure" or "Continue Journey" in the footer as a gold pill. Replace the server chip with a small save-status chip.

---

### 3.2 World

**Evidence:** in-game overworld and map overlay [4] (STORE3), [5], [7], [14].

**Layout in words**

A full-bleed portrait, top-down painted overworld. Terrain fills the screen: forests, pale roads, water, cliffs, village buildings, and a large regional landmark. The player's chibi avatar walks the map with companions. Foes, chests, dig spots, statues, and quest markers sit on the terrain.

The HUD stays at the edges. The top-left corner has a hero card with portrait, name, level, combat power, and HP. The top-right has resource chips, a minimap, and map buttons. A quest tracker sits on the left in a dark translucent panel. Round controls for camera, mount, and auto-path sit at the bottom-right. A chat box sits at the bottom-left in SxS; we skip chat.

The map overlay is a second view of the same world. It shows a parchment-and-gold framed map with region cards, completion callouts, and locked regions. The live view stays full-bleed; the map overlay may use a framed panel [4][7][14].

**Main colors**

| Region (SxS → Bladestaff) | Main colors |
| --- | --- |
| Verdantglade → Mossveil | Emerald `#63c76b`, light leaf `#9de27a`, deep green `#2f8f5a`, sand path `#fcebc2`, water `#3da5e6` |
| Cinder Ridge → Embercrag | Rust `#c86c55`, ember `#ff9d45`, purple sky `#5a327f`, basalt `#703628` |
| Aqualis → Tideharrow | Cobalt `#2f5b9e`, teal `#58bdb6`, lantern gold `#ffd36b`, mist `#bfe6f5` |
| Loong Haven → Jadefall | Jade `#76cd9e`, bronze `#c69f62`, cerulean `#3f93d6`, cloud gold `#fff0c8` |

HUD: translucent navy/plum `rgba(24, 22, 48, 0.72)`, cream text `#fff8e8`, gold accent `#ffd36b`. Map overlay: cream `#fffaf0`, gold frame `#e5c98f`, soft fog blue `#c4d0e2`, active gold `#ffd36b`.

**Fonts**

Serif display for region names and map headers. Rounded sans for quest text, counters, labels, and buttons. Use white or cream on dark HUD, and deep plum on cream overlays.

**Icon style**

Round dark discs with gold rims for controls. Small colored map markers: gold chest, cyan dig, green statue, pink companion, red foe, violet crown for a boss. Chibi sprites act as map units. The minimap uses simple colored tiles and a gold player arrow. Active region cards use a gold border; locked cards use a dashed border and a lock disc.

**Button shapes**

- 44–56 px circular utility buttons.
- Small pill chips for currencies and resources.
- Rounded-rectangle quest rows.
- Rounded region cards with a gold border when active.
- Small circular badges for map markers.

**Bladestaff adaptation:** keep the top-down painted overworld or floating-island diorama, corner HUD, region minimap, quest tracker, and 2–4 round utility controls. Omit chat, guild, events, shop, and PvP markers. Use the four original regions: **Mossveil, Embercrag, Tideharrow, and Jadefall** (rename map in §5.8). Resource chips show Gold, Lumen, and Refine Ore.

---

### 3.3 Battle

**Evidence:** battle screenshots [4] (STORE5), [14]; official gameplay claims [1][2]; auto-battle and class guides [8][9][13].

**Layout in words**

A portrait framed battle stage. An isometric tiled courtyard fills the center. The player's chibi avatar and one combat Fantomon (pet) stand lower-left. Enemies and the boss stand upper-right or center. Each unit has a small nameplate and HP bar.

A long boss HP bar sits at the top with a portrait, name, and level. A hero card with HP and power sits at top-left. A vertical column of round skill medallions runs down the left edge. Auto and speed controls sit near the top or beside the skill column. Cast bars, damage numbers, and bright VFX flash over the grid. The player never steers the character with a joystick [4][14].

**Main colors**

- Arena floor: sandstone/ivory `#f4e7c8`, `#d9b98c`, `#c0b69f`.
- Magic: cyan `#7be3ff` / `#27a4c7`, violet `#7459ee` / `#5c41d6`, gold `#ffd36b`.
- Ally HP: green `#22b26e` to `#7ee2a8`. Enemy HP: crimson `#df3f55` to `#ff8d8d`.
- HUD: dark `rgba(26, 24, 52, 0.72)` with cream text. Boss name: warm red `#a33f28`.
- Region variants: Mossveil (SxS Verdantglade) ivory/moss, Embercrag (Cinder Ridge) rose/terracotta, Tideharrow (Aqualis) slate-blue, Jadefall (Loong Haven) sand/bronze.

**Fonts**

Bold rounded sans for unit names, HP numbers, cooldown numbers, damage text, and toggles. Add a strong dark outline or shadow. Serif display for the boss name, wave banner, and "Victory" or "Defeat" title.

**Icon style**

Circular skill medallions with a gold or rarity rim and a painted glyph. Cooldown uses a dark ring or overlay with seconds. The element badge is a small colored disc. The boss icon is a round portrait disc. Utility icons are simple cream glyphs on dark discs. Floating combat text has a dark outline and stays readable over VFX.

**Button shapes**

- 48–64 px circular skill buttons. Ready state gets a gold glow. Cooling or empty state turns dark.
- Rounded pill toggles for AUTO and ×1/×2/×3 speed.
- Long rounded boss and unit HP bars.
- No joystick, no dodge button, no parry button.

**Bladestaff adaptation:** use our 8×5 isometric arena and add a "left" enemy count, a pause control, and a cream result card with a large gold pill primary and cream pill secondary. The battle party is the hero plus one combat pet. Use 4 active medallions with cast order, status badges for passives, the boss bar, hero and pet HP, the auto-battle controls from §5.6, and the result card.

---

### 3.4 Hero

**Evidence:** class and skill-swap panels [4] (STORE5), [7] store art, [14]; skill and class systems [8][9][10][11][12].

**Layout in words**

A light cream/ivory menu page. The top bar has a back button, hero identity (avatar, name, level, combat power), and currency chips. A large character portrait or class card sits on the left. Tabs run across the top of the content area. SxS shows "Technique", "Charm", and "Shard" tabs [4].

The Technique tab shows 4 active skill slots and a grid of owned skill medallions. The Charm tab shows 4 passive skill slots and passive cards. The Shard tab holds upgrade materials [4]. A class-switch view shows two class portraits with "OR" between them, then a grid of class cards. Each class card has a chibi portrait, a colored background, and a class name. The selected card gets a gold border and a bright action button [4][7][14].

**Main colors**

- Warm white/cream `#fffdf8` and `#f3ead8`; pale blue-grey `#dfe8f4`.
- Gold `#ffd36b` and `#d8a23c`; ink `#2b3550` and `#574a72`.
- Gold/yellow primary CTA for Equip and Upgrade. Lime-yellow `#e8ff5a` only for the class-swap confirm button.
- Class-card accents: blue, green, red, brown, and violet.
- Selected state: gold border with a soft warm glow.

**Fonts**

Serif display for "Hero", "Class", banner titles, and class names. Rounded sans for tabs, stats, descriptions, level pills, and buttons. Use heavy bold sans for numbers.

**Icon style**

Circular gold-rimmed medallions in a 3–4 column grid. Rarity or element sets the ring color. A small level pill sits at the bottom. Class cards are rounded squares with a chibi portrait on a flat color background. Tabs use small line icons. Use star or ornament dividers between sections.

**Button shapes**

- Gold/yellow pill primary button for "Equip" and "Upgrade". Lime-yellow pill `#e8ff5a` only for the class-swap "Apply" confirm.
- Cream pill secondary button.
- Circular gold-rim back button.
- Segmented tab pills.
- Rounded cards with a double gold border when selected.
- One primary action per panel.

**Bladestaff adaptation:** show 4 active and 4 passive slots, cast-order numbers 1–4 on active medallions, and the 4-tier class path with names from §5.3. The Skills tab has **Active Skills** and **Passive Skills** sections; keep Gear as its own tab. Show **Appearance**, **Class**, **Companions**, and **Pets** as clear panels; follow §5.1–5.5 for their rules. Keep class cards chibi and key art full-proportion. The gacha is for skills and pets, never for heroes.

---

### 3.5 Summon

**Evidence:** in-game gacha screenshot [5]; TapTap gallery [14]; gacha, skill, and pity details [8][11][12][17].

**Layout in words**

A cream/white menu. A serif header sits at top-left. SxS labels its banner screen "Aeonic Gacha". Currency chips sit at top-right. A featured-banner strip below the header shows the banner name and a rounded dropdown. The center holds a large wish machine: a glass orb with pastel capsules on a gold/brass stand. Featured skill or relic cards float left and right in gold frames. Two large pill buttons anchor the bottom: white for a single draw, yellow/gold for a ten-pull. A five-tab bottom nav sits below [5].

**Main colors**

- Warm white `#fffdf8`; pale blue `#eaf3fb`.
- Gold `#ffd36b` and `#c9943d`; ink `#3b3352`.
- Gem cyan `#62b8ff`.
- Capsule pastels: pink `#ffd7e0`, lilac `#d9c8ff`, mint `#c9f5e1`.
- Primary yellow `#ffd84d`; secondary cream `#fffaf0`.

**Fonts**

Serif display for the header and banner name. Rounded sans for currency numbers, labels, and button text. Use it for our added rates and pity text too. No script or blackletter font. Keep rates and costs large enough to read on a phone.

**Icon style**

Gold-rimmed currency chips with coin or gem glyphs. Featured cards sit in rounded gold frames. Star pips show rarity. The orb, capsules, or altar are the main ornaments. Rates and pity tiles (our addition) use rarity color as a soft tint, not a solid flood. Bottom nav uses simple glyphs and small labels.

**Button shapes**

- Large pill buttons with fully rounded ends. Cream/white for ×1; yellow/gold for ×10.
- Both buttons have a soft top highlight and drop shadow.
- Small pill currency chips.
- Rounded dropdown for banner choice.
- Rounded cards for featured items.
- State the count and the cost on every draw button.

**Bladestaff adaptation:** use two earned-Lumen banner tabs: **Skill Summon** and **Pet Summon**. Add a plain cream Rates and Pity card above the draw buttons. Keep the ×1 / ×10 layout and show rates and pity in plain sight. Costs, rates, pools, and pity follow §5.7. Use one original glass-orb or altar centerpiece. No paid currency, no premium banner, no relic gacha, no shop, no VIP, no battle pass, and no limited-time pressure.

---

### 3.6 Home

**Evidence:** in-game home screenshot [5]; official store images [4] (STORE4, STORE5), [14], [17]; Home, cart, and bed systems [8][18][26].

**Layout in words**

SxS officially calls this screen **Home** [18][26]. The scene is a full-bleed portrait isometric cutaway of a cozy home or camp. A warm cottage with a coral/terracotta roof sits at center. The roof is cut away to show a lit bedroom and living area. The chibi hero rests or stands inside. A cart, workbench, garden, and supply chests sit on the terrace. Floating islands and clouds sit behind.

The HUD repeats the world corners: hero card at top-left; resource chips at top-right; quest or daily tracker on the left; round event/menu buttons on the right; chat at bottom-left; round controls at bottom-right; and a five-tab bottom nav. Tapping a station opens a cream sheet or modal. The sheet has a serif "Blessing" or "Rewards" header, an item grid, upgrade rows, and yellow buttons. SxS shows items such as Rolla, Stellatie, Battle Essence, Wood, Stone, Raw Ore, Chrono Sand, and Basic Treats [4][5][17].

**Main colors**

- Roof coral/terracotta `#e8785a`; wall cream `#f7e3c2`; wood `#8a5a38`.
- Grass emerald `#6fcf6d`; sky `#8fd6f5`; warm window gold `#ffd36b`.
- HUD dark `#2a2a4a` with cream/gold.
- Sheet cream `#fffaf0`; soft pink header `#ffd7e0`.
- Upgrade buttons bright yellow `#ffd84d` with dark text.

**Fonts**

Serif display for "Blessing", "Rewards", and sheet titles. Rounded sans for station labels, resource names, timers, and buttons. Numbers are bold and high-contrast. Use deep plum ink on cream sheets.

**Icon style**

Resource and item icons are round medallions or rounded tiles with gold or brown frames and painterly item art. Station markers are round badges with a simple glyph. HUD controls are dark discs with gold rims. Bottom nav uses a simple glyph plus a small label. The active tab gets a gold/cream highlight.

**Button shapes**

- Bright yellow pill or rounded-rectangle "Upgrade" or "Claim" button with dark text.
- Cream secondary button.
- Dark round side buttons.
- Five-tab bottom navigation bar.
- Sheet rows as rounded cards; reward tiles as rounded squares.
- Keep the home scene visible behind sheets; do not cover it with a hard full-page panel.

**Bladestaff adaptation:** use the UI label **Home** and keep it as the fifth tab (World, Battle, Hero, Summon, Home); the internal code route may stay `idle`. Keep the Traveling Merchant. Show the bed, supply cart, Beacon Statues, merchant booth, and pet nook as hotspots. Use cream sheets and yellow Claim/Upgrade pills. Omit event, shop, VIP, guild, and chat icons. Keep the mood warm, calm, and readable.

---

## 4. Rules

### 10 Do rules

1. **Use the two art modes on purpose.** Use full-proportion anime for key art, portraits, and banners. Use chibi (2–2.5 heads tall) for world, battle, home, and class-card sprites.
2. **Show the world first.** Let the title citadel, overworld, battle arena, or home cutaway fill the screen. Keep HUD at the edges so the scene stays readable.
3. **Match the surface to the job.** Use dark translucent HUD panels on live scenes. Use cream/parchment panels with thin gold borders for menus, sheets, cards, and modals.
4. **Use the two-type system.** Use Cinzel-like serif for display titles and Nunito-like rounded sans for UI copy, numbers, and buttons. Make important numbers bold and high-contrast.
5. **Use medallions for game things and simple glyphs for actions.** Skills, classes, items, currencies, and pets get round gold-rimmed medallions. Map, menu, close, auto, speed, and pause controls get dark round discs with simple cream inline-SVG glyphs.
6. **Reserve gold and yellow for action and reward.** Gold marks reward, rarity, and primary action. Yellow pills are main actions. Cream pills are secondary. Lime-yellow `#e8ff5a` is only for the class-swap confirm. Red/coral marks danger or defeat. Green marks healing or ally HP. Violet/cyan marks magic.
7. **Make the 4 + 4 loadout readable.** Show four active medallions with cast-order numbers 1–4. Show four passive slots with a clear label. Show active slot level, rarity ring, and cooldown state. Passive skills trigger automatically and do not get battle buttons.
8. **Draw job tiers as a path.** Show class cards in a clear branch: Warrior/Mage → four archetypes → T3 → T4. Mark locked, current, and selected cards with a border and a badge, not color alone.
9. **Use pill, rounded-rectangle, and round buttons with thumb-sized targets.** Keep every tap target at 44 px or more. Use one primary button per panel. Show cost and result in the label.
10. **Keep the full auto-battle loop clear.** One tap starts the fight. AUTO stays on; there are no manual cast buttons. Show speed, pause, boss HP, hero and pet HP, active skill order, and the result. The player plans before battle and watches during it.

### 10 Do Not rules

1. **Do not copy, trace, or download SxS art, logos, wordmarks, UI frames, icons, screenshots, characters, or text.** Do not use the SxS name or logo as Bladestaff branding.
2. **Do not use pure black, pure grey, or flat low-contrast UI.** Use deep plum/navy ink, cream, and gold. Never set 8–9 px grey text on cream.
3. **Do not cover the center of a play scene with an opaque panel.** Keep World, Battle, and Home visible. Put controls at the edges and slide sheets up from the bottom.
4. **Do not mix more than two font families.** No comic, script, blackletter, or monospace fonts in UI. No all-caps body copy. No long text over busy illustration.
5. **Do not use sharp square buttons, 3D bevels, glassmorphism, or tiny icon-only controls for main actions.** Do not make important buttons smaller than 44 px or hide them in corners.
6. **Do not use photoreal, 3D-render, horror, gore, or sci-fi looks.** No soft airbrushed faces, no flat vector-only scenes, no checkerboard placeholder fields, and no pure black outlines.
7. **Do not flood the HUD with rainbow icons, event badges, chat, shop, guild, PvP, or pass buttons.** Limit live HUD to the hero card, 2–4 resource chips, minimap/quest, and 2–4 round controls. Do not add fake notification dots.
8. **Do not use paid-currency, store, VIP, battle-pass, or FOMO visuals.** No "buy" labels, price tags, countdown offers, locked premium tracks, or "limited" timers. All summon currency is earned in play.
9. **Do not hide system state.** No missing cooldowns, no unlabeled icon-only skill slots, no vanishing auto-battle controls, no locked slot without "Unlocks Lv X", and no result screen without rewards or a clear next step.
10. **Do not turn Bladestaff into a hero-collector gacha or add copied SxS names, characters, or lore.** The player has one avatar. The summon pool is skills and pets. Use the original names in §5.8 for all player-visible text and art. Do not add Aethyris, Originisle, or any other SxS name.

---

## 5. Systems we copy

Copy the rules and information design, not SxS assets, art, or content. Use the original names in §5.8 for Bladestaff.

### 5.1 4 active + 4 passive skills

| Item | Detail |
| --- | --- |
| What SxS does | Skills split into **Techniques** (active) and **Charms** (passive). A full loadout equips 4 Techniques + 4 Charms. Battle Essence upgrades the **slot**, not the skill; swapping in a new skill keeps the slot level, and "Quick Upgrade" spreads resources evenly [18][23]. All eight slots use the same upgrade path; no separate passive-slot currency or unlock track is documented [18][23]. Duplicates raise skill quality. Players can keep up to seven loadouts [9]. |
| What Bladestaff copies | Four active slots and four passive slots. Active and passive slots unlock in pairs at Lv 1, 2, 5, and 9. Passive slots use the same slot XP curve as active slots (max Lv 30), keep their level when a skill is swapped, and need no separate currency. Players can mix Sword and Staff skills. The summon pool includes active and passive skills. Loadout presets are supported. Hero → Skills has **Active Skills** and **Passive Skills** sections. Passive skills trigger automatically from their conditions. |
| Guardrail | This is the core build system. Do not reduce passive skills to stat sticks. Each passive must change a clear trigger, condition, or effect. Do not add passive buttons to the Battle HUD. |
| Decision | Add the four passive slots in the next code pass. They unlock with the matching active slot (question 1 in §7). |

### 5.2 Cast order

| Item | Detail |
| --- | --- |
| What SxS does | Official copy says players mix skills and "change cast order" [1][2]. Auto-battle runs the chosen setup. Community guides give order rules: cast a buff before a big attack, and cast knockback skills such as Mountain Collapse last so they do not disrupt follow-up area attacks [11][13]. |
| What Bladestaff copies | Active slots are numbered 1 → 2 → 3 → 4. The player can reorder them before battle. Auto-battle uses this order as its priority and skips skills that are on cooldown. Show the order in Hero and Battle. Highlight the current or next cast. |
| Guardrail | Cast order is a plan, not a timing mini-game. There is no dodge, parry, or rhythm input. |

### 5.3 Job tiers

| Item | Detail |
| --- | --- |
| What SxS does | One avatar starts as Warrior or Mage. Each base class branches into two Tier 2 archetypes, then each archetype advances through Tier 3 and Tier 4. Total: 14 classes across four tiers [9][10]. An ordinary switch costs 10 Dawnium and restarts the new class at Lv 1. Lossless conversion unlocks at Lv 100: free weekly, converts skills to the new class at the same tier with 3 loadout choices, and Dawnium can bypass the limit. Summon pity does not reset [9][19]. |
| SxS tier paths | **Warrior** → Duelist → Berserker → Conqueror; **Warrior** → Knight → Paladin → Guardian; **Mage** → Sorcerer → Archmage → Destroyer; **Mage** → Sage → Arcanist → Dominator [9][10]. |
| SxS roles | Melee DPS (Duelist line), tank (Knight line), ranged AoE DPS (Sorcerer line), healer/DoT/summoner (Sage line) [9][10]. |
| Unlock pattern in SxS | Tier 2 at Cinder Ridge, Lv 44 (Day 4 after server start); Tier 3 at Aqualis, Lv 82 (Day 12); Tier 4 at Loong Haven, Lv 106 (Day 47). Bladestaff ignores server-day timing [9][10]. |
| Bladestaff tier paths (original names) | **Warrior** → Vanguard → Bladeborn → Sword Saint (melee DPS); **Warrior** → Warden → Sentinel → Aegis Lord (tank); **Mage** → Invoker → Stormcaller → Star Sovereign (ranged AoE DPS); **Mage** → Oracle → Dreamweaver → Dawn Keeper (healer/DoT/summoner). Total: 14 classes across four tiers. |
| Bladestaff gates and class change | Tier 2: Embercrag opens at Lv 6. Tier 3: Tideharrow opens at Lv 11. Tier 4: Jadefall opens at Lv 17. After a gate opens, switch freely from Hero → Class. Class change is free, keeps player level and slot levels, keeps all Sword and Staff skills usable, and does not reset summon pity. No weekly lock, cooldown, or level restart. |
| Guardrail | Do not copy SxS class names, server-day timing, seasonal resets, paid class-change bypasses, or SxS class art. |
| Decision | Use the original class tree and region gates above (question 3 in §7). |

### 5.4 Pets

| Item | Detail |
| --- | --- |
| What SxS does | Pets are called **Fantomons** and are separate from story **Companions**. Companions are named NPCs who mainly give passive stats and affinity bonuses; later game data adds separate companion modes (Spar and Bond Odyssey, up to 3 companions), which Bladestaff skips [8][22]. Fantomons come from their own gacha and give stats, passive skills, and a unique active skill. The system has 4 stat slots (1 main at 100%, 3 support at 50%; all other owned Fantomons give 20%) plus 1 combat Fantomon chosen separately from any owned pet [20]. Guides place the unlock around Lv 50–51 depending on patch; the pet banner uses its own currency, and Treats level pets [8][19][20]. |
| What Bladestaff copies | Keep the six named characters as story **Companions** with passive bonuses only; skip Spar and Bond Odyssey; they leave the normal battle party. Add an original pet line summoned from Pet Summon with earned Lumen. Pets unlock at Lv 11 when Tideharrow opens. One chosen combat pet fights beside the hero. Four bond slots add pet stats to the avatar: 1 lead at 100%, 3 support at 50%, and all other owned pets at 20%. Treats level pets; duplicate copies unlock evolution. Show Companions and Pets as separate Hero sections and show the active pet in Home. |
| Guardrail | Original creatures only. Do not copy SxS Fantomon designs, names, or gacha art. Do not let companions and pets share a slot or a card frame. |
| Decision | Companions stay passive; pets fill the battle ally role with 1 combat slot and 4 bond slots (question 4 in §7). |

### 5.5 Character creation

| Item | Detail |
| --- | --- |
| What SxS does | One character slot per server. At the start, the player customizes the avatar for free, picks a unique name, and chooses Tier 1 Warrior or Mage in the tutorial. Appearance includes body (male/female), skin color, eye color, hair color, face variants (ears, eyes, brows, mouth, forehead mark), and cosmetic tabs for hairstyle, outfit, headwear, facewear, makeup, and backwear [2][8][24]. Later changes use a Shapeshifting Mirror bought with Dawnium (exact price and free changes are unconfirmed) [8]. |
| What Bladestaff copies | Flow: New Journey → Appearance → Name → Warrior or Mage → short intro → world. Launch options: body A/B, 6 skin tones, 6 hairstyles, 8 hair colors, 6 eye colors, 4 face presets, and 2 starter outfits (Sword tunic, Staff robe) that mix freely. Skip launch headwear, facewear, makeup, and backwear. Use an original look; the chibi sprite and portrait show the chosen options. Keep one local save. Recustomization and renaming are free from Hero → Appearance; no mirror item and no cosmetic shop. |
| Guardrail | No server choice, no paid appearance item, no copied SxS outfits or visages, and no event-only appearance locks. |
| Decision | Use this free creator and free Hero → Appearance recustomization (question 5 in §7). |

### 5.6 Full auto-battle

| Item | Detail |
| --- | --- |
| What SxS does | Official copy and guides say fights run on auto-battle with no manual character control. AI characters reposition, predict enemies, chase targets, and unleash ultimate skills. The player's decisions happen before battle in the build, passives, cast order, class, and gear [1][2][8][13]. |
| What Bladestaff copies | A battle runs from start to finish without input. AI handles movement, target choice, skill order, cooldowns, and ultimates. Remove tap-to-cast and ULT taps; AUTO stays on. Keep pause, ×1/×2/×3 speed, and auto-repeat. End with a clear result and reward screen. No dodge, parry, or movement stick. |
| Guardrail | The player must be able to read why a fight was won or lost: show boss HP, hero and pet HP, active casts, and order. Passive skills show as status badges, not buttons. |
| Decision | Full auto-battle only. Remove the optional manual cast override in the next code pass (question 2 in §7). |

### 5.7 Summon banners and rates

| Item | Detail |
| --- | --- |
| What SxS does | Skills, Fantomons, and Relics use separate banners and currencies [19]. Skill banners roll 1% Legendary, 7% Epic, 22% Rare, and 70% shards, with pity Rare+ within 10, Epic+ within 30, and Legendary within 70. One Stellatie converts from 100 Dawnium; a Premium skill banner uses paid or event Covenite. Fantomon banners use Bond Trinkets, 0.8% top rarity, and 5% Epic, with Epic within 30 and top rarity within 80; Summon Crystals arrive every 10 pulls and buy shop pets [19][20]. Relic banners open at Lv 30 and use other currencies [19]. |
| What Bladestaff copies | Two earned-Lumen banners. **Skill Summon:** 4 rarities, rates Common 69% / Rare 22% / Epic 8% / Legendary 1%, cost 100 Lumen (×1) or 900 (×10), pity Rare 10 / Epic 30 / Legendary 70, duplicates convert to Lumen, pool includes active and passive skills. Common 69% fills the SxS 70% shard slot. **Pet Summon:** opens at Lv 11; cost 100 Lumen (×1) or 900 (×10); 0.8% Legendary pet, 5% Epic pet, 94.2% Rare pet or duplicate shards; pity Epic+ within 30, Legendary within 80; duplicates unlock evolution. Both banners use the ×1 / ×10 pill layout and a plain cream Rates and Pity card. |
| Guardrail | No shared skill-and-pet banner, no premium or paid banner, no relic gacha, no pet shop, no paid currency, and no limited-time pressure. Pity never resets on class change [19]. |
| Decision | Keep the ×1 / ×10 layout and current skill banner economy; add Pet Summon as the second earned-Lumen banner (question 6 in §7). |

### 5.8 Original names for Bladestaff

The current build uses several SxS-derived names. Replace them in all player-visible UI, copy, art labels, and new docs. Old names stay only as internal code IDs and save keys until the code pass. This pack uses the Bladestaff names for Bladestaff and SxS names only when describing SxS.

**Current build names to rename:**

| Current build (SxS-derived) | Bladestaff name | Use |
| --- | --- | --- |
| Kanstein | **Lorvale** | World |
| Verdantglade | **Mossveil** | Forest region; code id `verdantglade` |
| Cinder Ridge | **Embercrag** | Volcano region; code id `cinder` |
| Aqualis | **Tideharrow** | Ocean region; code id `aqualis` |
| Loong Haven | **Jadefall** | Bronze ruin region; code id `loong` |
| Auroradrasil | **Dawnroot** | World tree |
| Drasilgard | **Rootshade** | Mossveil village |
| Fortburg | **Emberhold** | Embercrag fortress |
| Hieromon | **Ascendant** | Boss title (for example, Ascendant of Roots) |
| Ignis (Cinder boss) | **Pyraxis** | Avoids the post-launch SxS region name Ignis |
| Goddess Statues | **Beacon Statues** | Exploration statues |
| Dawnium | **Lumen** (plural Lumens) | Earned summon currency |

**SxS terms that must not appear as Bladestaff labels:**

| SxS term | Bladestaff term |
| --- | --- |
| Technique / Charm | **Active Skills / Passive Skills** |
| Fantomons | **Pets** |
| Aeonic Gacha | **Summon** (with Skill Summon and Pet Summon tabs) |
| Shapeshifting Mirror | **Appearance** (free in Hero) |

Do not add SxS-only names such as Aethyris, Originisle, Rolla, Stellatie, Luminium, Covenite, or Bond Trinkets. Keep current Bladestaff cast names (Aria, Lyra, Sylph, Garrick, Mizuki, Long) as original characters.

---

## 6. Systems we skip

Do not add UI, art, copy, data, or code for these four systems. If a later request adds one, update both this file and `ART_STYLE.md` first.

| System | What SxS has | Decision for Bladestaff | Replacement |
| --- | --- | --- | --- |
| **PvP** | Solo arena and team tournament arenas, weekly ladders, and PvP rewards. Reviews say spending strongly affects the top of the ladder [6][8]. | Skip all PvP, rankings, leaderboards, arena tickets, and PvP rewards. | PvE regions, bosses, and optional challenges. |
| **Guild** | Guilds unlock at Lv 15. They add donations, a guild boss, a guild shop, and guild wars [6][8]. SxS also has co-op dungeons and raids, separate from guilds [8]. | Skip guilds, chat, co-op, friends, servers, and heraldry. Single-player only. | Solo play. Battle party is the hero plus one combat pet; the six story companions give passive bonuses. |
| **Paid currency** | Luminium is paid-only and gates gear enhancement, advanced crafting, and some unlocks. Dawnium is earnable or purchasable. Stellatie is a skill pull ticket; Covenite is a premium skill-summon currency; Bond Trinkets pull Fantomons. The game also sells a monthly card, VIP progress, and top-up packs from $0.99 to $99.99 [2][6][7][17][19]. | Skip real-money purchases, shops, VIP, monthly cards, paid-only materials, paid-only tickets, and purchasable pulls. | Earned currencies only: Gold, Lumen (earned summon currency), and Refine Ore. All power comes from play. |
| **Battle pass** | Seasonal battle pass with a paid reward track. Missing days lowers value [6]. | Skip passes, paid reward tracks, premium tiers, and expiry pressure. | Home idle storage (Bed and Cart), region discovery, Beacon Statues, and the Traveling Merchant form the reward loop. |

---

## 7. Resolved questions

Each item gives the SxS fact and the Bladestaff decision. The detailed rules live in §5; this list is the short answer index. All 10 questions are settled; none are still open.

1. **Passive skill slots — add four.** SxS runs 4 active + 4 passive slots on one slot-upgrade path [18][23]. Bladestaff unlocks active + passive pairs at Lv 1, 2, 5, and 9 and uses shared slot XP (max Lv 30). Rules: §5.1; layout: §3.4.
2. **Manual cast override — remove it.** SxS is full auto-battle with no manual character control [1][2][8]. Bladestaff keeps AUTO on and removes tap-to-cast and ULT taps. Rules: §5.6; layout: §3.3.
3. **Job tiers and class change — original names, free change.** SxS has 14 classes with tier gates at Lv 44 / 82 / 106; ordinary switches cost 10 Dawnium and restart at Lv 1, while lossless conversion opens at Lv 100 [9][10][21]. Bladestaff uses original names, gates at Embercrag Lv 6, Tideharrow Lv 11, and Jadefall Lv 17, and makes class change free from Hero → Class after the gate. Rules: §5.3.
4. **Pets vs companions — separate systems.** SxS Companions mainly give passive stats and affinity, while Fantomons are combat pets (1 combat pet + 4 stat slots) from their own gacha; SxS also has separate companion modes that we skip [8][20][22]. Bladestaff keeps the six named characters as passive story Companions and adds pets as the battle ally: 1 combat pet + 4 bond slots, unlock at Lv 11. Rules: §5.4; arena: §3.3; Hero layout: §3.4.
5. **Character creation — free creator.** SxS has free starting appearance choices, then name, then Warrior or Mage; later changes use a Shapeshifting Mirror bought with Dawnium [2][8][24]. Bladestaff uses Appearance → Name → class → intro → world, with 7 option groups and free recustomization from Hero → Appearance. Full option counts: §5.5.
6. **Summon structure — two earned-Lumen banners.** SxS separates Skills, Fantomons, and Relics into different banners and currencies [19][20]. Bladestaff keeps Skill Summon (current 4 rarities, 100 / 900, 10 / 30 / 70 pity) and adds Pet Summon at Lv 11 (0.8% Legendary, 5% Epic, 30 / 80 pity). Rates, costs, and layout: §5.7; UI: §3.5.
7. **Home name — use Home.** SxS officially calls the screen Home [18][26]. Bladestaff changes the bottom-nav label from Idle to Home and keeps it as the fifth tab; the internal route stays `idle`. Layout: §3.6; HUD: §4 rule 7.
8. **Art modes and fonts — approved.** SxS uses full-proportion anime for key art and chibi for in-world scenes and class cards; no SxS font name was confirmed in the public sources checked [4][14]. Bladestaff uses both art modes with Cinzel (display) and Nunito (UI) as final fonts. Art rules: `ART_STYLE.md` §1, §4, and §7.
9. **HUD density — minimal set is final.** Bladestaff skips SxS chat, events, right icon rail, shop, PvP, and guild markers. Final HUD: hero card, 3 resource chips (Gold, Lumen, Refine Ore), World minimap and quest tracker, 2–4 round utility controls, 5-tab nav, and Battle hero/pet HP, boss HP, 4 active medallions, speed/pause, and cast bars; passives are status badges. Rule: §4 rule 7; art: `ART_STYLE.md` §2.
10. **Legacy SxS names — rename before launch.** The legacy terms are SxS names [17][25]. Bladestaff replaces them with the original names in §5.8 for all player-visible text, UI, and art; old names stay only as internal code IDs and save keys. Name map: §5.8.

---

## 8. Sources

All sources were checked on 20 December 2026.

1. Sword x Staff official site — https://swordxstaff.boltray.com/
2. Sword x Staff on the App Store — https://apps.apple.com/us/app/sword-x-staff/id6751270546
3. Sword x Staff on Google Play — https://play.google.com/store/apps/details?id=com.zjcs.android.us
4. Sword x Staff Wiki (Fandom), official store images STORE1, STORE2, Store3, Store4, Store5 — https://swordxstaff.fandom.com/wiki/Sword_X_Staff
5. PlaynForge review and in-game screenshots (10 Nov 2026) — https://www.playnforge.com/sword-x-staff-review
6. Wanderer review (19 May 2026, updated 11 Sep 2026) — https://playwanderer.online/game-reviews/sword-x-staff
7. ScoredApps review (21 Sep 2026) — https://scoredapps.com/games/sword-x-staff/
8. Prydwen Beginner Guide (updated 22 Jul 2026) — https://www.prydwen.gg/sword-x-staff/guides/beginner-guide
9. Prydwen Classes and Roles (updated 26 May 2026) — https://www.prydwen.gg/sword-x-staff/guides/classes-and-roles
10. BlueStacks Class Guide (27 Aug 2026) — https://www.bluestacks.com/blog/game-guides/sword-x-staff/sxs-class-guide-en.html
11. Kanstein Codex Skills Guide (23 Aug 2026) — https://swordxstaff.online/guides/skills-guide/
12. ManaBuy Skills Guide (27 Nov 2026) — https://manabuy.com/blog/sword-x-staff/sword-x-staff-skills-guide
13. iPhoneAppsArena review (23 Jun 2026) — https://iphoneappsarena.com/sword-x-staff/
14. TapTap Sword x Staff gallery — https://www.taptap.io/app/33986758
15. "Sword x Staff - Title Screen / Main Menu with Music" (YouTube Short) — https://www.youtube.com/shorts/z5-vvrK1pHY
16. Sword x Staff official launch trailer — https://www.youtube.com/watch?v=lOC5yRZdvVE
17. Kanstein Codex home page (avatar, map, home/Blessing, and gacha screenshot captions) — https://swordxstaff.online/
18. Sword x Staff Official Adventurer's Handbook Vol. 1 (14 May 2026) — https://swordxstaff.boltray.com/news/196?lang=en
19. Prydwen Gacha System guide — https://www.prydwen.gg/sword-x-staff/guides/gacha-system
20. Prydwen Fantomon Guide — https://www.prydwen.gg/sword-x-staff/guides/fantomon-guide
21. Sword x Staff Wiki (Fandom), Class Change — https://swordxstaff.fandom.com/wiki/Class_Change
22. Sword x Staff Compass Companion Codex — https://swordxstaff-compass.com/companions
23. Prydwen Tips and Tricks — https://www.prydwen.gg/sword-x-staff/guides/tips-and-tricks
24. Sword x Staff Compass Character Studio — https://swordxstaff-compass.com/character
25. Boltray official lore post, "Exploring the Kanstein Wilds" (14 May 2026) — https://swordxstaff.ltgamesglobal.com/news/191
26. Sword x Staff official launch FAQ (Fandom mirror) — https://swordxstaff.fandom.com/wiki/Sword_x_Staff_LAUNCH_FAQ
