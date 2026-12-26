# kee-catch

Vibe coded kitty app, now dark, gritty, heavy metal and set in hell. A browser game: you're a cat in a spiked leather wristband looking down at your own two paws, swatting at things that crawl out of the pit.

## How to play

- The title screen has **Start new game**, **How to play** and **Settings**. Start new game opens a popup where you pick your cat (**Paxton**, **Nora**, **Ruby**, **Cosmo**, **Frankie** or **Viktor**; each has its own paws) and a difficulty, then hit **Let's play**. Close the popup with ✕, Esc, or a click outside it.
- **1** or **←** swats with your left paw, **0** or **→** with your right. On a phone or tablet, tap the left or right side of the screen.
- Catch hell rats, burning skulls, bats and flies for points. Catching several in a row multiplies your points.
- During a game, the **gear** in the top right (or **Esc**) opens a short menu: background music and **Exit game**, which goes back to the title screen. The game stands still while the menu is open, and pauses by itself if you switch to another tab or window.

## Difficulty

| | Hellfire bees | Something gets away | Help |
|---|---|---|---|
| **Easy** | none | free | — (a 2-minute round, since you can't lose lives) |
| **Medium** | swatting one costs a life | free | spiked brass knuckles: 5 seconds where bees can't hurt you (and are worth 20 points). Bones: get back a life. Both are rare. |
| **Hard** | swatting one costs a life | costs a life | none |

You have 9 lives on Medium and Hard. Each difficulty keeps its own best score.

## Accessibility

See [AUDIT.md](AUDIT.md) for the usability and WCAG 2.1 accessibility review and what was changed.

## Running it

The game has heavy-metal background music (made in the browser, no audio files) and no sound effects.

Open `index.html` in a web browser. There's nothing to install. The Metal Mania and Barlow Condensed fonts are in `fonts/`, so they work offline.

## Playing it as an app

On a phone, open the game's web address and tap **Get the app** on the title screen. It goes on your home screen as **Kee-Catch 2**, opens full screen with no browser bars, and works offline after the first visit. The pieces are `manifest.webmanifest` (name, icons, full screen), `sw.js` (offline copy) and `icons/`. If you add a file the game needs, add it to the list in `sw.js` too.

It shares a web address with the first Kee-Catch, so its app id, offline copy and saved scores all have their own names (`kee-catch-2`, `keecatch2`). Keep them different from the first game's, or the two will overwrite each other.
