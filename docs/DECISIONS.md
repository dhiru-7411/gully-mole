# Gully Mole — Design Decisions

Rulings on GDD rules that were unclear or conflicting. The GDD stays the source of truth; this file fills its gaps.

## Confirmed by owner (2026-11-16)

| # | Topic | Decision |
| --- | --- | --- |
| D1 | Tagging "on your own half" | The **target** must be on the tagger's half. The tagger's own position doesn't matter. |
| D2 | Spy and the object | The spy can pick up and carry the object, but entering any base while carrying it never wins. The spy has to hand it off. |
| D3 | Detective handcuffs | Reusable. The Detective can keep arresting until they go Out (second wrong arrest). This covers teams with 2 spies. |
| D4 | Team split | The server shuffles teams randomly every round. Odd counts are uneven (9 players = 5 vs 4). Spies per team follow that team's size (7+ = 2 spies). |

## Defaults (proposed, not objected to)

| # | Topic | Decision |
| --- | --- | --- |
| D5 | Spy's iced hand | While the hand is iced, the spy can't secretly freeze again until it thaws (20 s) or is melted at a fireplace. |
| D6 | What "seen" means | A fake teammate who isn't frozen and has the spy inside their vision radius with line of sight. Only a seen **silent pass** auto-reveals the spy. A seen secret freeze or unfreeze shows the witness a short visual cue (evidence only, no reveal). |
| D7 | Footprints | They don't show who made them, and anyone within vision can see them, not only the Detective. |
| D8 | Huddles | Both teams chat at the same time in separate rooms. Default length is 2.5 min (configurable), and the Leader who called it can end it early. |
| D9 | Shame drag | A teammate next to the Detective holds a "drag" button and moves at about 50% speed (configurable). |
| D10 | Frozen players | Can still use quick messages, the whisper channel and huddle chat. |
| D11 | Detective notification | Includes a ping on the map at the frozen teammate's position. |
| D12 | Tagging the spy | ~~The spy's real team can tag them under the normal tagging rules.~~ **Replaced by D54.** |
| D13 | Repo | Local git in `~/gully-mole`. A GitHub remote is added at M6 (deploy). |

## Made during M0 (tell me if you disagree)

| # | Topic | Decision |
| --- | --- | --- |
| D14 | Phaser version | The kickoff says "Phaser 3", but it also says to use current stable versions. Phaser 4.2.1 is the current stable release, and its API is nearly the same as Phaser 3's, so we use Phaser 4. |
| D15 | Room codes | 1000–9999 (no leading zero, so they read clearly over a call). The code is the Colyseus room id. |
| D16 | Joining mid-round | Not allowed: the room locks when the host starts. Players who drop out can rejoin their own seat (refresh-safe) for 5 min during a round, or 20 s in the lobby. |
| D17 | Host leaves | Host passes to the earliest-joined human who is still connected. Bots never host. |
| D18 | Dev bots | Bots count toward the 8-player minimum. Allowed unless `NODE_ENV=production` (override: `ALLOW_BOTS=true`). |
| D19 | Max players | 20 per room for now (configurable). |

## Art and map (owner, 2026-11-16) — details in `docs/ART.md`

| # | Topic | Decision |
| --- | --- | --- |
| D20 | Theme | The teams are **Blue** and **Green**, and each base is a **den** in its color. The Police/Chor theme is dropped from the visuals. The rules don't change: wherever the GDD says "Police" or "Chor", read "Blue team" or "Green team". |
| D21 | Characters | Style C: blobs with eyes, drawn with shapes in code. Blue team wears a cap, Green team a bandana, and green is lighter than blue so color-blind players can tell them apart. |
| D22 | Map size | The world grows from 1440×810 to 2400×1350, with 48 obstacles. Blob diameter is 44, vision radius 300. |
| D23 | Camera | Zoom is set per screen so everyone sees the same 650 units of height. Bigger screens make things bigger, not further-seeing. |
| D24 | Out view | A player who is Out keeps their own camera on their frozen blob, with normal vision. No spectating teammates, so nobody can leak info over voice. |
| D25 | Fog | Outside your vision the map is dimmed: walls and lanes stay visible. Players, the potli and clues are hidden, and the server never sends them. |
| D26 | Team names | Not final. "Blue" and "Green" are placeholders, kept in one place in `shared/src/config.ts` so a rename is a one-line change. |

## Made during M1 (tell me if you disagree)

| # | Topic | Decision |
| --- | --- | --- |
| D27 | Blobs and each other | Blobs pass through each other; only the map blocks movement. That way nobody can block a lane by standing in it, and a team can't body-wall its den. Tagging (M2) is about touching, not bumping. |
| D28 | Map gaps | Every open gap between obstacles is at least one blob (44) wide, so nobody gets wedged. That meant moving 4 trees from the design preview (plus their Green twins). A test enforces the rule. |
| D29 | Speed | 220 units/s, so crossing the map takes about 11 s. Easy to tune in `config.ts`. |
| D31 | Dens and the run home (owner) | Dens sit flat on the end lines like football goals, with no space behind them. The route from the potli to a den zig-zags: a blocker in the centre lane, a wall jutting into the next lane, a cart, then a "goalkeeper" wall in front of the den. A test fails if a straight run home ever opens up again. |
| D32 | Action buttons (owner) | One big smart button whose label changes with what you can do right now (Grab / Tag / Snatch / Unfreeze, and later Arrest / Drag / the spy's secret actions), plus a **Pass** button that appears only while you carry the potli with a teammate beside you. Keyboard: Space = big button, E = Pass. If two actions are possible at once, the more urgent one wins: Unfreeze > Tag > Snatch > Grab. |
| D33 | Picking up the potli (owner) | Press the button (**Grab**) while standing on a loose potli. Walking over it doesn't pick it up. |
| D34 | Tagging (owner) | Press **Tag** when an enemy on your half is within reach. Brushing past someone never freezes them. |
| D35 | Leader | One random Leader per team, picked every round. Everyone can see who leads (fire-lamp badge). |
| D36 | Snatch countdown | The countdown only keeps running while the snatcher stays beside the carrier (within 1.25× snatch reach). Freezing or passing cancels it. Each team sees it as an orange ring shrinking around the carrier. |
| D37 | Timeout before M5 | ~~A round that runs out of time is a draw.~~ **Replaced by D59** (stats decide). |
| D38 | Carrier speed | Carrying the potli slows you to 0.85× (config), so chasers can catch up. The Leader's carry bonus (×1.25) still applies on top, as long as no teammate is frozen. |
| D39 | Scoring (owner, changes the GDD) | **You score by carrying the potli into the ENEMY's den**, at the far end of their half, like football. Your own den is the goal you defend, and it's where you spawn. Why: under the GDD rule (score in your own den), the team that grabbed first was safe on its own half at once. In 20 simulated games, every round ended in about 12 s and the potli was never taken back. With D39 the potli changes hands several times a round and wins split evenly. |
| D40 | Frozen-Leader arrow | The arrow pointing to a frozen Leader is shown to that Leader's teammates only (GDD freezing section). |
| D41 | Bot positions | Dev bots play positions: about half of each team defends their own half, the rest attack, and the Leader rescues frozen teammates. Bots react after 0.35–0.9 s, so they're beatable. |
| D42 | Role button | A second button, **Q** on keyboards, for role actions: Detective **Arrest**, spy **Ice** (secret freeze) and **Free** (secret unfreeze), anyone **Drag** / **Let go** for a shame-frozen Detective. It only appears when one of these is possible, so the big button stays predictable. |
| D43 | What you see | Only players inside your vision circle (300) that no wall blocks, including your teammates. Exceptions: you always see yourself, and your frozen Leader (for the arrow). Seeing teammates outside vision would let you track the spy. The server never sends anyone else. |
| D44 | Spy's normal actions | A spy can also tag "enemies" (really their own team) on their sitting team's half, to look loyal. |
| D45 | Footprints | For 4 s after a secret freeze, the spy leaves anonymous prints every 0.35 s. Each print fades after 20 s, and you only receive the ones you can see. |
| D46 | Seen silent pass | The spy is exposed to everyone (a red "SPY" over their head). They stay in play until the Detective arrests them. |
| D47 | Who can be arrested | Any teammate within reach who isn't already Out, frozen or not. |
| D48 | Shame drag | Press **Drag** beside a shame-frozen Detective of your team. They trail behind you, you move at 50%, and reaching a fireplace frees them. That works once per round, and **Let go** stops dragging. |
| D49 | Whisper | Spy only: a text line (up to 80 characters) to their real team. Nobody else receives it. |
| D50 | Iced hand | Sent only to players within 160 of the spy. It melts instantly within reach of a fireplace. |
| D51 | What blocks sight | Buildings, carts, chai stalls and trees. Fireplaces are low and don't. |
| D52 | Easy bots (dev) | A lobby switch, on by default: bots never grab or snatch the potli, so one person can test roles without bots ending the round in seconds. |
| D53 | Closer camera, tighter vision (owner) | Camera view height goes from 650 to **520** (zoomed in about 25%). Vision radius goes from 300 to **230** for Normal players and Leaders, and **280** for Detectives and spies, who hunt and sneak. The iced hand shows within 140. This replaces the numbers in D22–D23. Everything is tunable in `shared/src/config.ts`. |
| D54 | Your own spy (owner playtest) | **A team can't tag the spy it planted.** They look like an enemy, but the team knows they're its own (GDD), so freezing them only hurt that team, and bots kept doing it. The spy can still tag their real team to look loyal (D44). The sitting team can't tag the spy (same team), so only the Detective's arrest stops a spy. |
| D55 | Bigger map, slower blobs (owner) | The map grows 1.5× in each direction to **3600 × 2025**: the same layout with everything (buildings, lanes, dens, trees) scaled up, while blobs stay 44 wide. Speed drops from 220 to **190**. A carried potli now needs about 10 s from the middle to a den, plus the zig-zag, instead of about 5.5 s. Tunable with `MAP_SCALE` (`shared/src/map.ts`) and `movement.playerSpeed`. |
| D56 | Huddle details | One huddle at a time across both teams. During a huddle, movement, actions and passes are ignored, and the round timer, Leader thaw and snatch countdowns all stop. Chat lines go to everyone **sitting** in the sender's team (so the spy hears their fake team), are capped at 120 characters and 2 lines per second, and only exist during a huddle. Bots say 0–2 lines each, and spy bots use their own lines. |
| D57 | Quick messages | The GDD's four lines, with "Object" written as "Potli": "Spy near the fire!", "Leader frozen!", "Potli on the left!", "Trust me bro". They go to your team only (the spy hears and can send to their fake team), work while frozen, and are limited to one every 1.5 s. Each shows as a speech bubble over the sender (if you can see them) and in the feed. Keys 1–4. |
| D58 | Spy bots' fake loyalty (owner playtest) | A spy bot only freezes its real teammates when a genuine fake teammate is watching, and even then only half the time. Never when unwatched. (Human spies may still do it whenever they like, as the GDD's "fake loyalty".) |
| D59 | Stats units | Team score = sum of weight × count, with negatives subtracted. Weights are 1 each (placeholders). Hold time counts per 10 s; "closest to scoring" is 0–10 (how far from the middle toward the goal the potli got while carried). Spy actions count for the spy's **real** team, and "untraced" freezes are those of spies never exposed or arrested. A timed-out round goes to the higher score; equal scores are a draw. This replaces D37. |
| D60 | Awards voting | Voting opens when the round ends and lasts up to 90 s. It closes early once every connected human has voted. Bots vote straight away. Awards go to **opponents**, meaning players whose real team isn't yours (after the reveal everyone knows). Each award at most once per voter. The host can skip voting with **Back to lobby**. |
| D61 | Situational and settings awards | "Settings" awards (Delulu Detective, Fumbled the Bag, Main Character Syndrome, Professional Yapper, Caught in 4K) are on by default, and the host can switch each off in the lobby. Situational ones only show if the moment happened: a wrong arrest; a carrier frozen in the last quarter of the way to the goal; a spy exposed or arrested. |
| D62 | Honesty bonus and MVP | 1 point per award received, plus 1 honesty point per pick that matches the stats. The stat checks: Ate goes to the top personal impact; NPC Energy to the lowest; Delulu to a wrong arrester; Fumbled to the fumbler; Caught in 4K to an exposed or caught spy; Main Character to the most hold time among carriers who got frozen; Yapper to the most huddle lines. Lowkey, Rizz and Sus are vibes, so they get no honesty check. MVP is the most total points, with ties broken by personal impact. |
| D63 | Tag cooldown (owner) | After you **Tag** someone, you can't Tag again for **10 s**, and your big button shows "Tag 7…". Only normal tags count: the spy's Ice keeps its own 20 s iced hand, and Grab, Snatch, Unfreeze, Pass, Arrest and Drag aren't affected. The cooldown pauses during huddles. Bots follow it too. Tunable: `timers.tagCooldownSec`. |
| D64 | Hosting | Server on Render's free web service via `render.yaml` (Node 22, `npm ci --omit=dev`, health check `/health`, auto-deploy from `main`). Website on Netlify via `netlify.toml`, with the server address in `VITE_SERVER_URL`. `tsx` moved to the server's runtime dependencies so a production install can start it. |
| D65 | Bots online | `ALLOW_BOTS=true` on Render at first so the host can test alone online. Switch it to `false` in Render's Environment tab for real games. |
| D66 | Sleeping server | The home page pings `/health` as soon as it opens, which wakes Render's free server. If the server doesn't answer within 1.5 s, a banner explains the wait. |
| D67 | Quick messages folded | The 4 quick-message chips fold into one small **Say…** button on the right edge, because the open chips covered your blob near the right side of the map. Keys 1–4 still send straight away. |
| D30 | Joystick | A floating joystick on the left 60% of the screen, analog (push further = faster), with a small deadzone. The right side is kept free for action buttons. |
| D68 | Two potlis (owner) | **Two potlis**, on the half line, one north and one south of the centre (each the other turned 180°). Carry one into the enemy's den and it's **dropped there, scored** (your hands are free again). **Win when both potlis sit scored in your goal den at the same time.** A scored potli can be stolen back out by anyone except the team that scored it, and then it no longer counts. **One at a time**: while carrying you can't grab, snatch or receive a pass. **The den is the attackers' turf**: inside your goal den you can tag its defenders, so nobody can camp in front of a scored potli. A public score (Blue x/2 · clock · Green x/2) sits by the timer, and the Leader gets a gold arrow to each potli still in play. In bot-only simulations (8–14 players, 18 rounds), the first potli is scored after about 30–45 s (about as long as a whole single-potli round used to last), rounds last about 70 s on average (up to 4 min), and wins split 9–9. |
| D69 | First-timer guide | A 5-page **How to play** card (goal, controls, freezing, secret roles, talk/time/awards) opens by itself on someone's **first visit** (remembered in localStorage as `gully.howtoSeen`), and any time from the **❓ How to play** button on the home and lobby screens. Next/Back, swipe, arrow keys, Esc or Skip. Its numbers (tag cooldown, snatch time, huddles) are read from the config, so the text stays right when values change. |
| D70 | Dens belong to the team that scores there (owner) | Each den is named and coloured after the team that **drops potlis in it**. You start in the other team's den and carry potlis across the map into **your den**, on the far side. The rules are the same as D39/D68; only the names changed, because a player carried a potli into the den marked with their colour (their spawn) and expected it to drop. **Your den is your safe zone**: nobody can tag you inside it, and you can still tag enemies who come in to steal a scored potli back (D68). In code, `MAP.dens[team]` is still where `team` spawns. |
| D71 | Random potli spots (owner) | Each round the two potlis drop at random spots instead of the middle (replaces the start spots in D68). The server picks them with `shared/src/loot.ts`: at least 28% of the den-to-den walk from both dens, at least 45% of it from each other, and on average equally far from both teams (within 5%). All distances are walking routes around walls. "Closest to scoring" now counts from where that potli started. |
| D72 | Who gets the arrow (owner) | Only **Leaders** see where an untouched potli is. From the moment **anyone** picks it up, **everyone** gets its arrow, and keeps it if it's dropped. No arrow to a potli your team has scored. The public arrow carries a rounded position and **never who holds it**, because a silent pass would otherwise reveal the spy in network traffic. Bots follow the same rule. |
| D73 | Boost (owner) | Everyone can sprint at **1.5x for 1.5 s**, then waits **10 s** (from the start of the boost). **Off while carrying a potli**: you can't start one, and picking a potli up ends it. Being frozen ends it too. Shift, or the **Boost** button. The boost is part of each movement input, so it feels instant, and the server checks every step. The cooldown pauses during huddles. Tunable: `movement.boost`. |
| D74 | Phone top bar | On screens up to 700 px wide the clock and score get their own row, with the team badge and the Leader's **Huddle** button below them (the score had covered the button). The controls hint moves under the badge when there's no room beside the clock, alerts can use the full width, the spy's Whisper button moves above the other buttons so the big one never shifts, and the "turn your phone" tip sits above the buttons and fades after 8 s. |
