# verse-type

A small typing test for Bible verses (KJV and WEB, both public domain).

- `bun run dev`: start at http://localhost:3000
- `bun test`: run the tests
- `bun run build`: static site in `dist/`
- `bun run verses`: re-download `src/verses.json` after editing the list in `scripts/fetch-verses.ts` (takes about 10 minutes because the API is rate limited)
