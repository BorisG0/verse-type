// Rebuilds src/verses.json from bible-api.com (public-domain KJV and WEB texts).
// The app never calls the API itself. To add verses, edit REFS and run `bun run verses`.
import type { Translation, Verse } from "../src/verses";

const REFS = `
Genesis 1:1; Genesis 1:27; Genesis 50:20; Exodus 14:14; Numbers 6:24-26; Deuteronomy 6:5; Deuteronomy 31:6;
Joshua 1:9; 1 Samuel 16:7; 2 Chronicles 7:14; Nehemiah 8:10; Job 19:25;
Psalm 1:1-2; Psalm 16:8; Psalm 16:11; Psalm 18:2; Psalm 19:1; Psalm 19:14; Psalm 23:1-3; Psalm 23:4; Psalm 23:6;
Psalm 27:1; Psalm 27:14; Psalm 34:8; Psalm 34:18; Psalm 37:4; Psalm 46:1; Psalm 46:10; Psalm 51:10; Psalm 55:22;
Psalm 56:3; Psalm 73:26; Psalm 90:12; Psalm 91:1-2; Psalm 100:4-5; Psalm 103:12; Psalm 118:24; Psalm 119:11;
Psalm 119:105; Psalm 121:1-2; Psalm 139:14; Psalm 139:23-24; Psalm 145:18;
Proverbs 3:5-6; Proverbs 4:23; Proverbs 15:1; Proverbs 16:3; Proverbs 16:9; Proverbs 17:17; Proverbs 18:10; Proverbs 27:17;
Ecclesiastes 3:1; Isaiah 9:6; Isaiah 26:3; Isaiah 40:8; Isaiah 40:31; Isaiah 41:10; Isaiah 43:2; Isaiah 53:5;
Jeremiah 29:11; Lamentations 3:22-23; Micah 6:8; Habakkuk 3:19; Zephaniah 3:17;
Matthew 5:14; Matthew 5:16; Matthew 6:33; Matthew 6:34; Matthew 7:7; Matthew 11:28-30; Matthew 28:19-20;
Mark 10:27; Mark 12:30; Luke 1:37; Luke 2:10-11; Luke 6:31;
John 1:1; John 1:14; John 3:16; John 8:12; John 11:25; John 13:34-35; John 14:6; John 14:27; John 15:5; John 15:13; John 16:33;
Acts 1:8; Romans 3:23; Romans 5:8; Romans 6:23; Romans 8:1; Romans 8:28; Romans 8:38-39; Romans 12:2; Romans 12:12; Romans 15:13;
1 Corinthians 10:13; 1 Corinthians 13:4-7; 1 Corinthians 13:13; 1 Corinthians 16:13-14;
2 Corinthians 4:18; 2 Corinthians 5:7; 2 Corinthians 5:17; 2 Corinthians 12:9; Galatians 2:20; Galatians 5:22-23; Galatians 6:9;
Ephesians 2:8-9; Ephesians 2:10; Ephesians 4:32; Ephesians 6:10-11; Philippians 1:6; Philippians 4:4; Philippians 4:6-7;
Philippians 4:8; Philippians 4:13; Philippians 4:19; Colossians 3:23; 1 Thessalonians 5:16-18; 2 Timothy 1:7; 2 Timothy 3:16-17;
Hebrews 4:12; Hebrews 11:1; Hebrews 12:1-2; Hebrews 13:8; James 1:2-3; James 1:5; James 4:7; 1 Peter 5:7;
1 John 1:9; 1 John 4:4; 1 John 4:7-8; 1 John 4:19; Revelation 3:20; Revelation 21:4
`.split(";").map((r) => r.trim()).filter(Boolean);

// Everything must be typeable on a plain US keyboard.
function clean(text: string): string {
  // Verses often start or end mid-quotation. Drop the quote marks if they don't pair up.
  const marks = text.replace(/[^\u201c\u201d]/g, "");
  if (marks.replaceAll("\u201c\u201d", "")) text = text.replace(/[\u201c\u201d]/g, "");
  if (!text.includes("\u2018")) text = text.replace(/([.,;:!?])\u2019/g, "$1");
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\s*[\u2013\u2014]\s*/g, " - ")
    .replace(/\u2026/g, "...")
    .replace(/\u00b6/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

async function get(ref: string, translation: Translation): Promise<string> {
  const url = `https://bible-api.com/${encodeURIComponent(ref)}?translation=${translation}`;
  for (let attempt = 0; attempt < 6; attempt++) {
    await Bun.sleep(attempt ? 15_000 : 2_100); // the API allows 15 requests per 30s
    const res = await fetch(url);
    if (res.ok) {
      const text = clean(((await res.json()) as { text: string }).text);
      if (!/^[\x20-\x7e]+$/.test(text)) throw new Error(`Untypeable character in ${ref}: ${text}`);
      return text;
    }
    if (res.status !== 429 && res.status < 500) throw new Error(`${ref}: HTTP ${res.status}`);
  }
  throw new Error(`${ref}: gave up after retries`);
}

const verses: Verse[] = [];
for (const ref of REFS) {
  verses.push({ ref, kjv: await get(ref, "kjv"), web: await get(ref, "web") });
  console.log(`${verses.length}/${REFS.length} ${ref}`);
}
await Bun.write(new URL("../src/verses.json", import.meta.url), JSON.stringify(verses, null, 2) + "\n");
