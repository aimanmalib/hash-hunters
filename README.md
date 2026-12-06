<div align="center">

<img src="docs/logo.png" width="96" alt="Hash Hunters logo: a green pixel monster with a gold crown">

# Hash Hunters

**A tiny browser JRPG where every monster hatches from a real Ethereum Sepolia block hash.**

By Aiman Malib · Sasa Teguh · Made for the JRPG Crypto Browser Games Jam on DoraHacks (20–22 Nov 2026)

[![Play now](https://img.shields.io/badge/play-in%20browser-ff7a45?style=flat-square)](https://aimanmalib.github.io/hash-hunters/)
[![Network](https://img.shields.io/badge/network-Sepolia%20testnet-5b8cff?style=flat-square)](https://sepolia.etherscan.io/)
[![No wallet](https://img.shields.io/badge/wallet-not%20needed-5be39b?style=flat-square)](#how-the-crypto-part-works)
[![License: MIT](https://img.shields.io/badge/license-MIT-lightgrey?style=flat-square)](LICENSE)

**[▶ Play](https://aimanmalib.github.io/hash-hunters/)** · [How to play](#how-to-play) · [Crypto mechanics](#how-the-crypto-part-works) · [Bahasa Melayu](README.ms.md)

<img src="docs/battle.png" width="280" alt="Battle screen: a green Leaf monster named Bokbok hatched from Sepolia block 12,189,291, with the block hash, transaction count and fullness shown above the fight">&nbsp;&nbsp;<img src="docs/game-over.png" width="280" alt="Game over screen showing floor 5 reached, the block range played, and a button to copy a challenge link">

</div>

## Contents

- [Highlights](#highlights)
- [How to play](#how-to-play)
- [How the crypto part works](#how-the-crypto-part-works)
- [Run locally](#run-locally)
- [Project structure](#project-structure)
- [Testing](#testing)
- [Limitations](#limitations)
- [Third-party assets](#third-party-assets)
- [AI tools](#ai-tools)
- [License](#license)

## Highlights

- **The chain is the level designer.** Each floor is one real block, and its hash becomes the monster.
- **Block time is your mana.** New blocks give you gas but also charge the monster's out-of-turn attack.
- **Zero setup.** No wallet, no sign-up, no test funds. It opens and plays on phones.
- **Shareable runs.** A challenge link gives a friend the same blocks and the same monsters.
- **Two languages.** English and Bahasa Melayu, switchable on the title screen.

## How to play

1. Press **Start live run**. Floor 1 is the newest Sepolia block, floor 2 is the next one, and so on.
2. Pick a command each turn:

   | Command | Cost | Effect |
   | --- | --- | --- |
   | Attack | free | Basic hit |
   | Hash Strike | 2 gas | Elemental hit, double damage on element advantage |
   | HODL | free | Guard this turn (60 % less damage) and heal 10 % |
   | Fork | 1 gas | Switch your element to the one that beats the monster |
   | Potion | 1 potion | Heal 50 % |
   | 51% Attack | full tank | Massive damage that ignores defense |

3. After each floor, pick one of three perks. Every 5th floor is a **Validator** boss.
4. If you clear a floor before its block exists, you wait for Sepolia to mine it.
5. When you fall, copy the challenge link and send it to a friend.

Elements: **Fire › Leaf › Water › Fire**, and **Volt ⇄ Void** beat each other.
Keyboard: `1`–`6` for commands, `1`–`3` to pick a perk.

## How the crypto part works

The game only reads public chain data. It never asks for a wallet, a signature, an approval or a transaction.

| Chain data | What it changes in play |
| --- | --- |
| Block hash | Monster name, 10×10 sprite, element, HP/ATK/DEF |
| New block mined (about every 12 s) | You gain 1 gas. The monster gains 1 FRONT-RUN charge and attacks out of turn at 3. |
| Block fullness (`gasUsed / gasLimit`) | ≥ 60 %: congested, monster ATK +25 %. ≤ 25 %: quiet block, you heal 20 %. |
| Transaction count | Adds monster HP |
| Hash contains `dead`, `beef`, `cafe`, `babe`, `face`, `f00d` or `c0de` | Legendary monster (stronger, drops a potion) |
| Hash ends in `00` | Shiny gold monster (drops a potion) |
| Start block number | Your hero's element, and the challenge link `?b=<block>` |

- **Network:** Ethereum Sepolia testnet, through public JSON-RPC endpoints (publicnode, dRPC, 1RPC) with automatic failover.
- **Wallet setup for judges:** none.
- **Fallback:** if every RPC is unreachable, the game switches to a simulated chain (12 s blocks, deterministic hashes) and labels it in the top bar.

## Run locally

Static files only, no build step and no dependencies:

```sh
git clone https://github.com/aimanmalib/hash-hunters.git
cd hash-hunters
python3 -m http.server 8000
# open http://localhost:8000
```

## Project structure

```text
index.html        screens and layout
style.css         pixel JRPG look, mobile-first
game.js           CONFIG, chain reader, monster generator, battle loop
i18n.js           all player text (English + Bahasa Melayu)
docs/             screenshots, logo, playtest script
```

Balance and network values (RPC list, block timing, player stats, boss interval, legendary words) live in `CONFIG` at the top of `game.js`.

## Testing

`docs/playtest.py` drives the game in Playwright WebKit with the iPhone 13 profile. It plays a full run automatically, takes screenshots, and reports console errors and page width.

```sh
python3 docs/playtest.py <output-dir> https://aimanmalib.github.io/hash-hunters/
OFFLINE=1 python3 docs/playtest.py <output-dir>   # blocks every RPC to test the fallback
```

Last result before the deadline: live Sepolia, GitHub Pages and offline mode each reached floor 5 (the first boss) with zero console errors and no horizontal scroll at 390 px.

## Limitations

- Combat rolls (damage spread, crits, enemy skill use) use the browser's random numbers. A challenge link repeats the monsters, not every roll.
- Live runs start at the newest block, so a fast player can catch up with the chain and wait about 12 s for the next floor. That wait is part of the design.
- Best score is kept in the browser only. There is no on-chain leaderboard, because judges should never need a wallet or test funds.
- Public RPC endpoints can rate-limit. The game polls once every 4 s and falls back to the simulated chain if all of them fail.

## Third-party assets

| Asset | License |
| --- | --- |
| [Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P) font by CodeMan38, via Google Fonts | SIL Open Font License 1.1 |
| [VT323](https://fonts.google.com/specimen/VT323) font by Peter Hull, via Google Fonts | SIL Open Font License 1.1 |
| Badges by [shields.io](https://shields.io/) (README only) | CC0 |

Sprites are drawn in code from block hashes and sounds are synthesized with the Web Audio API. The game ships no image or audio files.

## AI tools

Code, game text and balancing were written with Claude Code (Anthropic) during the jam. A human chose the concept and tested the game.

## License

[MIT](LICENSE) © 2026 Aiman Malib

## Work with Sasa Teguh

[![Work with Sasa Teguh: book a call](https://raw.githubusercontent.com/sasateguh/.github/main/assets/work-with-sasa-teguh.png)](https://sasateguh.com/book)

I built this project. I run [Sasa Teguh](https://sasateguh.com), a studio in Malaysia that builds websites found on Google and in AI answers, and sets up systems like this one for businesses.

[Book a call](https://sasateguh.com/book) · hello@sasateguh.com · [More from Sasa Teguh](https://github.com/sasateguh)
