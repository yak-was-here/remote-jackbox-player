# Remote Jackbox Player

![GitHub last commit (branch)](https://img.shields.io/github/last-commit/yak-was-here/remote-jackbox-player/master?label=last%20update) ![GitHub deployments](https://img.shields.io/github/deployments/yak-was-here/remote-jackbox-player/production?label=status)

Find and join live streamed Jackbox games from a single app. Get a player seat by joining sessions with less than 8 participants. Log in to Twitch. Click to find a random stream playing Jackbox games, browse the live ones, or join your favorite streamer by URL.

Try it on your phone 📲

[![Launch Remote Jackbox Player](https://img.shields.io/badge/Launch-Remote%20Jackbox%20Player%20↗%EF%B8%8F-blue?style=for-the-badge&color=319795)](https://remote-jackbox-player.yak-was-here.com)

Created by [yak](https://www.yak-was-here.com/)

[![X Follow](https://img.shields.io/twitter/follow/yak_was_here?style=social)](https://x.com/yak_was_here) [![GitHub followers](https://img.shields.io/github/followers/yak-was-here?style=social)](https://github.com/yak-was-here)

---

## Streaming Platform Support

| Platform           | Status                                                                               |
| ------------------ | ------------------------------------------------------------------------------------ |
| Twitch             | ✅ Supported                                                                         |
| YouTube            | Maybe if [requested](https://github.com/yak-was-here/remote-jackbox-player/issues/new/choose) |
| Kick               | Maybe if [requested](https://github.com/yak-was-here/remote-jackbox-player/issues/new/choose) |
| Steam Broadcasting | ❌ Unsupported (Stream delay, Lack of iOS support)                                   |

Found a 🐛? Create a [new issue](https://github.com/yak-was-here/remote-jackbox-player/issues/new/choose).

## Translations

The app follows the device's language and has a Language setting. Any language not listed here gets English.

| Language           | Code |
| ------------------ | ---- |
| English            | `en` |
| Spanish (Español)  | `es` |
| French (Français)  | `fr` |
| German (Deutsch)   | `de` |
| Italian (Italiano) | `it` |
| Russian (Русский)  | `ru` |

### Game sites in Russian

In Russian, the app asks once which site to play on, with jackbox.fun picked to start:

- [jackbox.tv](https://jackbox.tv/), the official site
- [jackbox.fun](https://jackbox.fun/), an unofficial copy of jackbox.tv that a Russian fan translation of the games uses. It says only games in Russian work there.
- [jackbox.ru](https://jackbox.ru/), another unofficial site for playing in Russian

Neither Jackbox Games nor this project runs the unofficial sites, and they may connect you to game servers Jackbox Games does not run, so use them at your own risk. You can change the choice in Settings, where it shows only while the app is in Russian.

We are looking for translators. [CONTRIBUTING.md](CONTRIBUTING.md) explains how to fix a translation or add a language.

## Development

```bash
npm install
npm run dev
npm run typecheck
npm run lint
npm test
npm run test:e2e
npm run build
```

`VITE_GA_MEASUREMENT_ID` turns on Google Analytics. It is read at build time and set only for Production in Vercel. Leave it unset and analytics stays off.

Besides page views, three things a person does are counted as events: `find_open` (they opened Find; the
automatic opening on arrival is not counted), `stream_join` with a `method` of `list`, `random`, `address`
or `link`, and `twitch_connect`. The events name no channel. The page address Google Analytics records
does include the `streamURL` parameter.
