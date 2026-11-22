# Hash Hunters

A tiny browser JRPG where every monster hatches from a real Ethereum Sepolia block hash.

**Play:** https://aimanmalib.github.io/hash-hunters/ (no wallet, no sign-up, works on phones)

Made for the JRPG Crypto Browser Games Jam (20–22 Nov 2026) on DoraHacks. The game itself can be switched to Bahasa Melayu from the title screen.

By Aiman Malib · Sasa Teguh

<p>
  <img src="docs/battle.png" width="300" alt="Battle screen: a purple Void monster hatched from Sepolia block 12,189,273, with the block hash, transaction count and fullness shown above the fight">
  <img src="docs/game-over.png" width="300" alt="Game over screen showing floor 5 reached, the block range played, and a button to copy a challenge link">
</p>

## How to play

- Every floor of the dungeon is one block on Sepolia. Floor 1 is the newest block when you press Start, floor 2 is the next block, and so on. If you clear a floor before its block exists, you wait for the chain to mine it.
- The block hash is the monster's DNA. It sets the name, the 10×10 pixel sprite, the element (Fire, Leaf, Water, Volt, Void) and the base stats.
- Commands: **Attack** (free), **Hash Strike** (2 gas, double damage on element advantage), **HODL** (guard and heal 10 %), **Fork** (1 gas, switch your element to the one that beats the monster), **Potion**, **51% Attack** (needs a full gas tank, ignores defense).
- Keyboard: `1`–`6` for commands, `1`–`3` to pick a perk.
- After each floor you pick one of three perks. Every 5th floor is a Validator boss.

## How the crypto part works

The game reads public chain data. It never asks for a wallet, a signature or a transaction.

| Chain data | What it changes in play |
| --- | --- |
| Block hash | Monster name, sprite, element, HP/ATK/DEF |
| New block mined (about every 12 s) | You gain 1 gas. The monster also gains 1 FRONT-RUN charge, and at 3 it attacks out of turn. Waiting for gas is a gamble. |
| Block fullness (`gasUsed / gasLimit`) | 60 % full or more: congested, monster ATK +25 %. 25 % or less: quiet block, you heal 20 %. |
| Transaction count | Adds monster HP |
| Hash contains `dead`, `beef`, `cafe`, `babe`, `face`, `f00d` or `c0de` | Legendary monster (stronger, drops a potion) |
| Hash ends in `00` | Shiny gold monster (drops a potion) |
| Block number of your start | Your hero's element, and the challenge link: `?b=<block>` gives a friend the same monsters on the same floors |

- **Network:** Ethereum Sepolia testnet, read through public JSON-RPC endpoints (publicnode, dRPC, 1RPC) with automatic failover.
- **Wallet setup for judges:** none needed.
- **If every RPC is unreachable,** the game switches to a simulated chain (12 s blocks, deterministic hashes) and says so in the top bar, so it stays playable.

## Run locally

Static files only, no build step:

```sh
python3 -m http.server 8000
# open http://localhost:8000
```

Tunable numbers (RPC list, block timing, stats, boss interval, legendary words) are in `CONFIG` at the top of `game.js`. All player text is in `i18n.js` (English and Bahasa Melayu).

## Testing

`docs/playtest.py` drives the game in Playwright WebKit with the iPhone 13 profile. It plays a run automatically (potions at low HP, then 51 %, Hash Strike or Attack), takes screenshots, and reports console errors and page width. Run it once against the live chain and once with `OFFLINE=1`, which blocks every RPC host so the simulated-chain fallback is used.

Last result before the deadline: both modes reached floor 5 (the first boss) with zero console errors and no horizontal scroll at 390 px.

## Limitations

- Combat rolls (damage spread, crits, enemy skill use) use the browser's random numbers. A challenge link repeats the monsters, not every roll.
- Live runs start at the newest block, so one fast player can catch up with the chain and wait about 12 s for the next floor. That wait is part of the design.
- Best score is kept in the browser's local storage only. There is no on-chain leaderboard, because the jam asked that judges never need a wallet or test funds.
- Public RPC endpoints can rate-limit. The game polls once every 4 s and falls back to a simulated chain if all of them fail.

## Third-party assets

| Asset | License |
| --- | --- |
| [Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P) font by CodeMan38, via Google Fonts | SIL Open Font License 1.1 |
| [VT323](https://fonts.google.com/specimen/VT323) font by Peter Hull, via Google Fonts | SIL Open Font License 1.1 |

Sprites are drawn in code from block hashes. Sounds are generated live with the Web Audio API. There are no image or audio files.

## AI tools

The code, text and balancing were written with Claude Code (Anthropic) during the jam. A human chose the concept and tested the game.

## License

MIT
