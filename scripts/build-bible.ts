// Rebuilds the Bible text from https://github.com/seven1m/open-bibles (all three are public domain):
//   public/bible/<translation>/<book>.json  chapters of verses, loaded by the app on demand
//   src/books.json                          book names and verse counts for the picker
//   src/verses.json                         the popular verses, from REFS below
// Run with `bun run bible`.
import type { Book, Range, Translation } from "../src/bible";
import type { Verse } from "../src/verses";

const SOURCE = "https://raw.githubusercontent.com/seven1m/open-bibles/3c3298f0e12b14f279c3080851e07745d8403d0a";
const FILES: Record<Translation, string> = {
  kjv: "eng-kjv.osis.xml",
  web: "eng-web.usfx.xml",
  luther: "deu-luther1912.osis.xml",
};

// USFX id (used in WEB and by the app), OSIS id (used in KJV and Luther), English name, German name.
const BOOKS = `
GEN Gen Genesis|1. Mose; EXO Exod Exodus|2. Mose; LEV Lev Leviticus|3. Mose; NUM Num Numbers|4. Mose;
DEU Deut Deuteronomy|5. Mose; JOS Josh Joshua|Josua; JDG Judg Judges|Richter; RUT Ruth Ruth|Rut;
1SA 1Sam 1 Samuel|1. Samuel; 2SA 2Sam 2 Samuel|2. Samuel; 1KI 1Kgs 1 Kings|1. Könige; 2KI 2Kgs 2 Kings|2. Könige;
1CH 1Chr 1 Chronicles|1. Chronik; 2CH 2Chr 2 Chronicles|2. Chronik; EZR Ezra Ezra|Esra; NEH Neh Nehemiah|Nehemia;
EST Esth Esther|Ester; JOB Job Job|Hiob; PSA Ps Psalm|Psalm; PRO Prov Proverbs|Sprüche;
ECC Eccl Ecclesiastes|Prediger; SNG Song Song of Solomon|Hoheslied; ISA Isa Isaiah|Jesaja; JER Jer Jeremiah|Jeremia;
LAM Lam Lamentations|Klagelieder; EZK Ezek Ezekiel|Hesekiel; DAN Dan Daniel|Daniel; HOS Hos Hosea|Hosea;
JOL Joel Joel|Joel; AMO Amos Amos|Amos; OBA Obad Obadiah|Obadja; JON Jonah Jonah|Jona; MIC Mic Micah|Micha;
NAM Nah Nahum|Nahum; HAB Hab Habakkuk|Habakuk; ZEP Zeph Zephaniah|Zefanja; HAG Hag Haggai|Haggai;
ZEC Zech Zechariah|Sacharja; MAL Mal Malachi|Maleachi;
MAT Matt Matthew|Matthäus; MRK Mark Mark|Markus; LUK Luke Luke|Lukas; JHN John John|Johannes;
ACT Acts Acts|Apostelgeschichte; ROM Rom Romans|Römer; 1CO 1Cor 1 Corinthians|1. Korinther;
2CO 2Cor 2 Corinthians|2. Korinther; GAL Gal Galatians|Galater; EPH Eph Ephesians|Epheser;
PHP Phil Philippians|Philipper; COL Col Colossians|Kolosser; 1TH 1Thess 1 Thessalonians|1. Thessalonicher;
2TH 2Thess 2 Thessalonians|2. Thessalonicher; 1TI 1Tim 1 Timothy|1. Timotheus; 2TI 2Tim 2 Timothy|2. Timotheus;
TIT Titus Titus|Titus; PHM Phlm Philemon|Philemon; HEB Heb Hebrews|Hebräer; JAS Jas James|Jakobus;
1PE 1Pet 1 Peter|1. Petrus; 2PE 2Pet 2 Peter|2. Petrus; 1JN 1John 1 John|1. Johannes; 2JN 2John 2 John|2. Johannes;
3JN 3John 3 John|3. Johannes; JUD Jude Jude|Judas; REV Rev Revelation|Offenbarung
`
  .split(";")
  .map((line) => {
    const [, id, osis, en, de] = line.trim().match(/^(\S+) (\S+) (.+)\|(.+)$/)!;
    return { id: id!, osis: osis!, en: en!, de: de! };
  });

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
`
  .split(";")
  .map((r) => r.trim())
  .filter(Boolean);

// Luther counts psalm titles as verses and splits a few chapters elsewhere.
const LUTHER_REFS: Record<string, string> = {
  "Psalm 18:2": "Psalm 18:3",
  "Psalm 19:1": "Psalm 19:2",
  "Psalm 19:14": "Psalm 19:15",
  "Psalm 34:8": "Psalm 34:9",
  "Psalm 34:18": "Psalm 34:19",
  "Psalm 46:1": "Psalm 46:2",
  "Psalm 46:10": "Psalm 46:11",
  "Psalm 51:10": "Psalm 51:12",
  "Psalm 55:22": "Psalm 55:23",
  "Psalm 56:3": "Psalm 56:4",
  "Isaiah 9:6": "Isaiah 9:5",
};

// Elements whose text is not part of a verse: footnotes, cross references, headings, psalm titles.
const SKIPPED = new Set(["note", "title", "f", "x", "d"]);

/** Maps "<book>.<chapter>.<verse>" to raw text. Handles OSIS (<verse osisID>) and USFX (<book>, <c>, <v>, <ve>). */
function parse(xml: string): Map<string, string> {
  const verses = new Map<string, string>();
  let book = "";
  let chapter = "";
  let verse: string | null = null;
  let skipping = 0;
  for (const [text, closing, name, attributes, empty] of xml.matchAll(/<(\/?)(\w+)([^>]*?)(\/?)>|[^<]+/g)) {
    if (!name) {
      if (verse && !skipping) verses.set(verse, (verses.get(verse) ?? "") + text);
    } else if (SKIPPED.has(name)) {
      if (!empty) skipping += closing ? -1 : 1;
    } else if (name === "verse") {
      // KJV marks verse ends with a separate element that has no osisID.
      verse = attributes!.match(/osisID=['"]([^'"]+)/)?.[1] ?? null;
    } else if (name === "ve") {
      verse = null;
    } else if (!closing && ["book", "c", "v"].includes(name)) {
      const id = attributes!.match(/id="([^"]+)/)![1]!;
      if (name === "book") book = id;
      else if (name === "c") chapter = id;
      else verse = `${book}.${chapter}.${id}`;
    }
  }
  return verses;
}

/** Reduces the text to characters found on a US (or for Luther, German) keyboard. */
function clean(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\s*\u2014\s*/g, " - ")
    .replace(/\u2303/g, "") // WEB's marker for a plural "you"
    .replace(/([a-zß][.,;:!?])(?=[A-Za-zÄÖÜäöü])/g, "$1 ") // the sources miss a few spaces
    .replace(/\s+([.,;:!?])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

/** A single verse often starts or ends mid-quotation. Drops the quote marks if they don't pair up. */
function dropUnpairedQuotes(text: string): string {
  const marks = text.replace(/[^\u201c\u201d]/g, "");
  if (marks.replaceAll("\u201c\u201d", "")) text = text.replace(/[\u201c\u201d]/g, "");
  if (!text.includes("\u2018")) text = text.replace(/([.,;:!?])\u2019/g, "$1");
  return text;
}

/** Raw text of every book, as chapters of verses. Verses a translation leaves out are empty. */
async function fetchBible(translation: Translation): Promise<string[][][]> {
  const res = await fetch(`${SOURCE}/${FILES[translation]}`);
  if (!res.ok) throw new Error(`${translation}: HTTP ${res.status}`);
  const source = parse(await res.text());
  return BOOKS.map(({ id, osis }) => {
    const prefix = translation === "web" ? id : osis;
    const chapters: string[][] = [];
    while (source.has(`${prefix}.${chapters.length + 1}.1`)) {
      const chapter = `${prefix}.${chapters.length + 1}`;
      const count = Math.max(...[...source.keys()].filter((k) => k.startsWith(`${chapter}.`)).map((k) => Number(k.split(".")[2])));
      const verses = Array.from({ length: count }, (_, i) => source.get(`${chapter}.${i + 1}`)?.trim() ?? "");
      while (!verses.at(-1)) verses.pop(); // WEB has an empty Romans 16:25, its text is at 14:24
      chapters.push(verses);
    }
    return chapters;
  });
}

const translations = Object.keys(FILES) as Translation[];
const bibles = Object.fromEntries(
  await Promise.all(translations.map(async (t) => [t, await fetchBible(t)] as const)),
) as Record<Translation, string[][][]>;

/** Turns "John 3:16-17" into a range. The names in REFS are English. */
function toRange(ref: string): Range {
  const [, name, chapter, start, end] = ref.match(/^(.+) (\d+):(\d+)(?:-(\d+))?$/)!;
  const book = BOOKS.find((b) => b.en === name)!.id;
  return { book, chapter: Number(chapter), start: Number(start), end: Number(end ?? start) };
}

function popular(translation: Translation, { book, chapter, start, end }: Range): string {
  const verses = bibles[translation][BOOKS.findIndex((b) => b.id === book)]![chapter - 1]!;
  return clean(dropUnpairedQuotes(verses.slice(start - 1, end).join(" ")));
}

const root = new URL("..", import.meta.url).pathname;
const write = (path: string, data: string) => Bun.write(root + path, data + "\n");

for (const t of translations) {
  for (const [i, { id }] of BOOKS.entries()) {
    await write(`public/bible/${t}/${id}.json`, JSON.stringify(bibles[t][i]!.map((chapter) => chapter.map(clean))));
  }
}

const books: Book[] = BOOKS.map(({ id, en, de }, i) => {
  const counts = (t: Translation) => bibles[t][i]!.map((chapter) => chapter.length);
  return { id, en, de, verses: { kjv: counts("kjv"), web: counts("web"), luther: counts("luther") } };
});
await write("src/books.json", `[\n${books.map((b) => JSON.stringify(b)).join(",\n")}\n]`);

const verses: Verse[] = REFS.map((ref) => {
  const range = toRange(ref);
  const lutherRange = toRange(LUTHER_REFS[ref] ?? ref);
  return {
    range,
    lutherRange,
    kjv: popular("kjv", range),
    web: popular("web", range),
    luther: popular("luther", lutherRange).replace(/^Ein (Psalm Davids|Lied im höhern Chor)\. /, ""),
  };
});
await write("src/verses.json", JSON.stringify(verses, null, 2));
