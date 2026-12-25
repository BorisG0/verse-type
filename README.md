# verse-type

A small typing test for the Bible: a verse of the day, random popular verses, or the whole text from any book, chapter and verse (or an exact range like `John 3:16-18`). It has the KJV, the World English Bible and Luther 1912, all public domain.

Best score, reading position and typed verses are kept in the browser's localStorage. There is no backend.

Play it at https://borisg0.github.io/verse-type/. Every push to `main` is tested and deployed there.

- `bun run dev`: start at http://localhost:3000
- `bun test`: run the tests
- `bun run build`: static site in `dist/`
- `bun run bible`: rebuild the Bible text in `public/bible`, `src/books.json` and `src/verses.json` from [open-bibles](https://github.com/seven1m/open-bibles), for example after editing the popular verses in `scripts/build-bible.ts`
