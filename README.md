# Remote Jackbox Player

![GitHub last commit (branch)](https://img.shields.io/github/last-commit/yak-was-here/remote-jackbox-player/master?label=last%20update) ![GitHub deployments](https://img.shields.io/github/deployments/yak-was-here/remote-jackbox-player/production?label=status) ![GitHub](https://img.shields.io/github/license/yak-was-here/remote-jackbox-player)

Easily find someone streaming Jackbox games and join in all from the same website. Get into a stream with under 8 viewers, where you are more likely to get a seat. Log in to Twitch. Click to find a random stream playing Jackbox games, browse the live ones, or join your favorite streamer by URL.

Try it on your phone 📲

[![Launch Remote Jackbox Player](https://img.shields.io/badge/Launch-Remote%20Jackbox%20Player%20↗%EF%B8%8F-blue?style=for-the-badge&color=319795)](https://remote-jackbox-player.yak-was-here.com)

Created by [yak](https://www.yak-was-here.com/)

[![X Follow](https://img.shields.io/twitter/follow/yak_was_here?style=social)](https://x.com/yak_was_here) [![GitHub followers](https://img.shields.io/github/followers/yak-was-here?style=social)](https://github.com/yak-was-here)

---

## Streaming Platform Support

| Platform           | Status                                                                               |
| ------------------ | ------------------------------------------------------------------------------------ |
| Twitch             | ✅ Supported                                                                         |
| YouTube            | If [requested](https://github.com/yak-was-here/remote-jackbox-player/issues/new/choose) |
| Steam Broadcasting | ❎ Unsupported (Stream delay, Lack of iOS support)                                   |

Found a 🐛? Create a [new issue](https://github.com/yak-was-here/remote-jackbox-player/issues/new/choose).

## Translations

The app follows the device's language and has a Language setting. It comes in English, Spanish, French, German, Italian and Russian, with English for any other. To add a language:

1. Add the code to `LOCALES` and its own name to `LOCALE_NAMES` in `src/i18n/locales.ts`.
2. Copy `src/i18n/messages/en.ts` to `<code>.ts`, translate, and end with `satisfies Messages`.
3. Add it to `MESSAGES` in `src/i18n/messages/index.ts` (typecheck fails until it is there).
4. Run `npm run typecheck && npm test`.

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
