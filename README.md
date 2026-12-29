# 读世界 Read the World

A Chinese reading app for secondary school students. No login; data stays on the device.

- **Today**: next article, the week's sessions, writing and speaking tasks
- **Read**: 30 graded articles (Roblox, history, creators, soccer, science), pasted articles, saved questions
- **Words**: flashcards with spaced repetition
- **Progress**: topics explored, exam scores, two weakest components, backup

## Run
    npm install
    npm run dict     # builds the dictionary and splits the articles into words
    npm run dev      # or: npm test, npm run build

`npm run build` makes a static site in `dist/` that any web host can serve over HTTPS. Installed to a home screen, it works offline.

## Add built-in articles
Add a block to a file in `content/`, then run `npm run dict`. Line prefixes: `@` id, strand, level, title, English title; `?` quiz, options and answer number (from 0); `!` phrase; `~` true-or-legend note; `&` discussion; `>` two related ids; `#` source; `=` names and special terms (`word|meaning|optional pinyin`). Corrected readings and meanings for common words go in `content/dict/fixes.txt`.

## Credits
Dictionary: CC-CEDICT, CC BY-SA 4.0. Title font: ZCOOL QingKe HuangYou, SIL Open Font License (`src/assets/huang-OFL.txt`).
