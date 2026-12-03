# THE LAST EMBER

A 2D top-down 16-bit dark fantasy Action RPG built with **Phaser 3**, **Vite**, and **Web Audio API**.

## Features

- **4 Connected Zones**: Ashenfall Village, Whispering Woods, Forgotten Ruins, and Ember Sanctuary, built with tile transitions, solid collision, hidden chests, traps, rune puzzles, and zone ambients.
- **Real-time Combat & Skills**:
  - 3-hit directional sword combo (`J` / Left Click)
  - Dodge roll with i-frames (`Space`)
  - 3 active Ember skills: **Ember Nova** (`K`), **Flame Dash** (`L` / `2`), and **Cinder Ward** (`U` / `3`)
  - Telegraphed melee & ranged enemy AI with dedicated death animations
  - Multi-phase bosses: **Ember Guardian** and **The Hollow King** (3 phases)
- **RPG Systems**: Inventory (`I`), Equipment & Upgrade Points, Shops (Blacksmith & Merchant), Quest Log with NPC turn-ins, Intro & Ending story cutscenes, Touch Controls, and versioned autosaving (`localStorage`).

## Controls

| Key / Input | Action |
| --- | --- |
| `WASD` / `Arrow Keys` | Move |
| `Shift` | Sprint (uses Stamina) |
| `Space` | Dodge Roll |
| `J` / `Left Click` | Sword Attack (3-hit combo) |
| `K` | Ember Nova (AoE burst) |
| `L` / `2` | Flame Dash (piercing lunge) |
| `U` / `3` | Cinder Ward (shield + mend) |
| `Q` / `1` | Quick Healing Potion |
| `E` | Interact / Talk / Advance Dialogue |
| `I` | Open Inventory / Gear / Quests |
| `Esc` | Pause / System Menu |

## Scripts

```bash
npm install        # Install dependencies
npm run dev        # Start Vite dev server
npm run build      # Build production bundle into dist/
npm run preview    # Preview production bundle
npm run gen-assets # Rebuild atlas, tileset, and JSON maps into public/assets/
npm test           # Run automated data and system unit tests
```
