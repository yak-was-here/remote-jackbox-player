# Promotion material

This folder holds the approved screenshots, the feature picture and the two clips (December 2026). The scripts in `scripts/promo/` make them again.

## What it shows

The selling points, in this order:

1. Easily find a stream.
2. Switch between the stream and the game.
3. Six languages (say however many there are now).

## Rules

The owner set these. Follow all of them.

- **Real content only.** Take pictures of the live app, https://remote-jackbox-player.yak-was-here.com/, with real streams, thumbnails and names. Never make any up.
- **Blur faces** (webcams, thumbnails, profile photos).
- **Blur stream and chat names** in pictures and clips: the channel in the address bar (keep `https://twitch.tv/` readable), the chat greeting, chat and gifter names, player names in a game and names on the stream itself.
  - Exception: the Find screens keep channel names, because the list is their point.
  - Names the app already blurs behind an open window (Settings, for one) are fine as they are.
- **Blur afterwards.** Anything laid over a live Twitch player pauses it.
- **Close the cookie banners** of jackbox.tv and Twitch without accepting them.
- **No 18+ streams.**
- **Join games only as audience, never as a player.**
- **Crude words typed by players:** replace only those words with harmless gibberish that matches the font and boxes, for example by copying letters from the same picture. Do not blur them and do not blur the other words. If it is unclear which words, send the picture and ask for them to be boxed in red.
- **Game screens** show a game in session behind the open menu. Pick one the menu stands out against, and do not darken it. Offer the owner a choice, with the menu open and closed.
- **The owner signs in to Twitch.** Never ask for the password, and never print or save the token.
- **Look at every picture and contact sheet** before showing it.
- **Approval first.** Show the owner the material. Commit it here only once it is approved, in a draft pull request into `preview`. Do not merge unless asked, and never into `master`.
- Never commit `promo-out/`. Its raw pictures show real names and faces.

## What to make

| File | Contents |
| --- | --- |
| `screenshots/phone-find.png`, `desktop-find.png` | The Find screen |
| `screenshots/phone-stream.png`, `desktop-split.png` | Watching a stream |
| `screenshots/phone-stream-menu.png` | The stream with the menu and its labels open, the best single picture of the app |
| `screenshots/phone-controls-game-<game>.png`, `phone-game-<game>.png` | A game in session, menu open and closed |
| `screenshots/phone-game.png`, `phone-controls.png`, `desktop-controls.png`, `phone-settings.png` | The join screen, menus and Settings |
| `remote-jackbox-player-feature.png` | Three phones side by side: Find, the stream with the menu open, the game with the menu open |
| `remote-jackbox-player-instagram.mp4` (1080x1920), `remote-jackbox-player-x.mp4` (1920x1080) | About 15 seconds: Find, then "Switch between stream and game in one tap" with the switch button highlighted, then "Now in six languages", then the name and address |

## Steps

Run from the repository root. They need Google Chrome, `npm install`, and ffmpeg (on the `PATH`, or its path in `FFMPEG`).

1. `node scripts/promo/signin.mjs`, and have the owner sign in. Leave it running.
2. `node scripts/promo/live.mjs` lists who is live. `node scripts/promo/live.mjs <channel> ...` pictures them into `promo-out/live/`, to choose a good stream and read room codes.
3. `node scripts/promo/shots.mjs <channel>`.
4. `node scripts/promo/game.mjs <channel> <ROOM CODE> <game-name>` while a game is running. Choose a pair and copy it to `promo-out/raw/phone-game-<game-name>.png` and `phone-controls-game-<game-name>.png`.
5. Look at each picture in `promo-out/raw/`, set its boxes in `scripts/promo/boxes.json` (`[x, y, width, height, blur]` in picture pixels), then `node scripts/promo/blur.mjs`. The boxes there are from December 2026: names differ in length and webcams move, so check every one.
6. `node scripts/promo/feature.mjs <game-name>`.
7. `node scripts/promo/video.mjs record <channel>`, look at the recordings in `promo-out/video/`, set the `clips` boxes, then `node scripts/promo/video.mjs build <game-name>`. Check `promo-out/instagram-sheet.png` and `x-sheet.png`, and watch both clips.
8. Once approved, copy the pictures from `promo-out/shots/`, the feature picture and the clips into this folder.

The article about the app on https://www.yak-was-here.com/work/remote-jackbox-player uses the same material, so update it too.
