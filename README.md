# 读世界 Read the World

A Chinese reading app for secondary school students. No login; data stays on the device.

- **Today**: next article, the week's sessions, a speaking task
- **Read**: 56 graded articles (Roblox, history, creators, soccer, science, future), pasted articles, saved questions
- **Play**: missing word, match, rebuild the line, speed read, and a choose-your-path story (`content/stories/`)
- **Words**: flashcards with spaced repetition
- **Progress**: rank, island, badges and reading log, with exam scores and backup behind it

## Run
    npm install
    npm run dict     # builds the dictionary and splits the articles into words
    npm run dev      # or: npm test, npm run build

`npm run build` makes a static site in `dist/` that any web host can serve over HTTPS. Installed to a home screen, it works offline.

## Add built-in articles
Add a block to a file in `content/`, then run `npm run dict`. Line prefixes: `@` id, strand, level, title, English title; `?` quiz, options and answer number (from 0); `!` phrase; `~` true-or-legend note; `&` discussion; `>` two related ids; `#` source; `=` names and special terms (`word|meaning|optional pinyin`). Corrected readings and meanings for common words go in `content/dict/fixes.txt`.

## Updating
Every push to `main` tests and publishes the site. The app checks for a new version when it opens or comes back to the front, and switches by itself. Saved data is stored separately, so it carries over. To keep his progress intact: never rename an article id, and never change the `read-the-world` storage key.

## Credits
Dictionary: CC-CEDICT, CC BY-SA 4.0. Title font: ZCOOL QingKe HuangYou, SIL Open Font License (`src/assets/huang-OFL.txt`).

## Parent page
`parent.html` shows a summary of the reader's progress. It is off until the reader turns on **Settings > Share with a parent**, and the app always shows when it is on. It uses a free Firebase project: put its `projectId` and `apiKey` (public identifiers, not secrets) in `src/data/share-config.json`, publish `firestore.rules`, and enable Anonymous sign-in. With the config empty, the feature is hidden. Every new article needs an entry in `content/parent.json`.
