// Canonical 66-book order. osis = OSIS code (used in verse refs), web = file name in the WEB source.
export const BOOKS = [
  ["Gen", "Genesis", "genesis"], ["Exod", "Exodus", "exodus"], ["Lev", "Leviticus", "leviticus"],
  ["Num", "Numbers", "numbers"], ["Deut", "Deuteronomy", "deuteronomy"], ["Josh", "Joshua", "joshua"],
  ["Judg", "Judges", "judges"], ["Ruth", "Ruth", "ruth"], ["1Sam", "1 Samuel", "1samuel"],
  ["2Sam", "2 Samuel", "2samuel"], ["1Kgs", "1 Kings", "1kings"], ["2Kgs", "2 Kings", "2kings"],
  ["1Chr", "1 Chronicles", "1chronicles"], ["2Chr", "2 Chronicles", "2chronicles"], ["Ezra", "Ezra", "ezra"],
  ["Neh", "Nehemiah", "nehemiah"], ["Esth", "Esther", "esther"], ["Job", "Job", "job"],
  ["Ps", "Psalms", "psalms"], ["Prov", "Proverbs", "proverbs"], ["Eccl", "Ecclesiastes", "ecclesiastes"],
  ["Song", "Song of Songs", "songofsolomon"], ["Isa", "Isaiah", "isaiah"], ["Jer", "Jeremiah", "jeremiah"],
  ["Lam", "Lamentations", "lamentations"], ["Ezek", "Ezekiel", "ezekiel"], ["Dan", "Daniel", "daniel"],
  ["Hos", "Hosea", "hosea"], ["Joel", "Joel", "joel"], ["Amos", "Amos", "amos"], ["Obad", "Obadiah", "obadiah"],
  ["Jonah", "Jonah", "jonah"], ["Mic", "Micah", "micah"], ["Nah", "Nahum", "nahum"], ["Hab", "Habakkuk", "habakkuk"],
  ["Zeph", "Zephaniah", "zephaniah"], ["Hag", "Haggai", "haggai"], ["Zech", "Zechariah", "zechariah"],
  ["Mal", "Malachi", "malachi"], ["Matt", "Matthew", "matthew"], ["Mark", "Mark", "mark"], ["Luke", "Luke", "luke"],
  ["John", "John", "john"], ["Acts", "Acts", "acts"], ["Rom", "Romans", "romans"],
  ["1Cor", "1 Corinthians", "1corinthians"], ["2Cor", "2 Corinthians", "2corinthians"],
  ["Gal", "Galatians", "galatians"], ["Eph", "Ephesians", "ephesians"], ["Phil", "Philippians", "philippians"],
  ["Col", "Colossians", "colossians"], ["1Thess", "1 Thessalonians", "1thessalonians"],
  ["2Thess", "2 Thessalonians", "2thessalonians"], ["1Tim", "1 Timothy", "1timothy"],
  ["2Tim", "2 Timothy", "2timothy"], ["Titus", "Titus", "titus"], ["Phlm", "Philemon", "philemon"],
  ["Heb", "Hebrews", "hebrews"], ["Jas", "James", "james"], ["1Pet", "1 Peter", "1peter"],
  ["2Pet", "2 Peter", "2peter"], ["1John", "1 John", "1john"], ["2John", "2 John", "2john"],
  ["3John", "3 John", "3john"], ["Jude", "Jude", "jude"], ["Rev", "Revelation", "revelation"],
].map(([osis, name, web], i) => ({ osis, name, web, index: i, testament: i < 39 ? "OT" : "NT" }));

export const BOOK_BY_OSIS = Object.fromEntries(BOOKS.map((b) => [b.osis, b]));

// Deuterocanonical / apocryphal books found in some translations (Catholic, Orthodox, Vulgate, LXX...).
export const EXTRA_BOOKS = [
  ["Tob", "Tobit"], ["Jdt", "Judith"], ["Wis", "Wisdom"], ["Sir", "Sirach"], ["Bar", "Baruch"],
  ["EpJer", "Epistle of Jeremiah"], ["PrAzar", "Prayer of Azariah"], ["Sus", "Susanna"], ["Bel", "Bel and the Dragon"],
  ["1Macc", "I Maccabees"], ["2Macc", "II Maccabees"], ["3Macc", "III Maccabees"], ["4Macc", "IV Maccabees"],
  ["1Esd", "I Esdras"], ["2Esd", "II Esdras"], ["PrMan", "Prayer of Manasses"], ["Ps151", "Additional Psalm"],
  ["Odes", "Odes"], ["PssSol", "Psalms of Solomon"], ["1En", "I Enoch"], ["EpLao", "Laodiceans"],
].map(([osis, name]) => ({ osis, name: name.replace(/^(I{1,3}|IV) /, (m) => ({ I: "1 ", II: "2 ", III: "3 ", IV: "4 " })[m.trim()]), source: name }));

// Book names as they appear in the scrollmapper translation files -> OSIS.
const ROMAN = { "I": 1, "II": 2, "III": 3, "IV": 4 };
export function sourceNameToOsis(name) {
  const n = name.trim();
  const extra = EXTRA_BOOKS.find((b) => b.source === n);
  if (extra) return extra.osis;
  const fixed = { "Song of Solomon": "Song", "Revelation of John": "Rev", "Psalms": "Ps" }[n];
  if (fixed) return fixed;
  const m = n.match(/^(I{1,3}|IV) (.+)$/);
  const plain = m ? `${ROMAN[m[1]]} ${m[2]}` : n;
  return BOOKS.find((b) => b.name === plain)?.osis ?? null;
}
