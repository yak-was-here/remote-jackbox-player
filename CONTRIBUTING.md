# Contributing

We are looking for translators. Remote Jackbox Player comes in English, Spanish, French, German, Italian and Russian. The translations are machine written (the Russian translation also draws on work performed by [JohnnyDey](https://github.com/JohnnyDey)), so corrections from people who speak these languages are very welcome.

Not comfortable with code? Open an [issue](https://github.com/yak-was-here/remote-jackbox-player/issues/new/choose) with the language, the text you saw and what it should say.

## Fix a translation

1. Open `src/i18n/messages/<code>.ts`, where `<code>` is `es`, `fr`, `de`, `it` or `ru`.
2. Change the text after the key. `en.ts` has the English under the same key.
3. Keep `{placeholders}` and `<tags>` as they are.
4. Run the checks and open a pull request into `preview`.

The share picture `public/share-<code>.png` shows the first sentence of `howTo.summary`. If you change that sentence, say so in the pull request.

## Add a language

1. Add its code to `LOCALES` and its own name to `LOCALE_NAMES` in `src/i18n/locales.ts`.
2. Copy `src/i18n/messages/en.ts` to `<code>.ts` and translate it. Shape the top and bottom of the file like `de.ts`: import the `Messages` type, name the object after the code and end with `satisfies Messages`.
3. Add it to `MESSAGES` in `src/i18n/messages/index.ts`.
4. Add its Open Graph code, such as `pt_PT`, to `OG_LOCALES` in `src/i18n/share.ts`.
5. Run the checks and open a pull request into `preview`.

A message with a count needs every plural form the language has (Russian has `one`, `few`, `many` and `other`). The tests check this.

A share picture is optional: a 1200 by 630 `public/share-<code>.png`, listed in `SHARE_PICTURES` in `src/i18n/share.ts`. Without one, shared links show the English picture.

## Wording

Address the reader informally. Keep these as they are: Remote Jackbox Player, Jackbox, jackbox.tv, jackbox.fun, jackbox.ru, The Jackbox Naughty Pack, Twitch, Brave, Brave Shields, Safari, iPhone, iPad, Mac, yak, URL and "Grant storage access".

## Version

Every pull request into `preview` raises the version: the patch number, or the minor number if it adds or removes a feature.

```bash
npm version patch --no-git-tag-version
```

## Run the checks

```bash
npm install
npm run typecheck
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

## Thanks

Thank you to [JohnnyDey](https://github.com/JohnnyDey) for translating an earlier version into Russian. The Russian here draws on that work.
