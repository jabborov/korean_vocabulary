# Korean Vocabulary — TOPIK I & II

Learn Korean vocabulary for the TOPIK I and TOPIK II exams, with English meanings, Uzbek translations and graded example sentences.

**Live site:** https://jabborov.github.io/korean_vocabulary/

## Vocabulary
| Level | Topics | Words |
|---|---|---|
| **TOPIK I** | **56** | **1,671** |
| **TOPIK II** | **89** | **2,662** |
| **Total** | **145** | **4,333** |

## Features
- **TOPIK I / TOPIK II filter** and a **search** across both levels: Korean words, English meanings and Uzbek translations. Matches are highlighted; exact words come first, then words that start with the search, then translations and meanings, with the selected TOPIK level first. Press **/** to jump to the search box, **Enter** to open the first result and **Esc** to clear
- **CEFR example sentences (A1–C2)** for every word, each with an **Uzbek translation**; the **A / B / C** buttons show both levels of a group (A = A1 + A2) and can be combined (A + C)
- **Synonyms and opposites** for nouns, verbs, adjectives, adverbs and the other parts of speech: determiners, expressions, numerals, counters, pronouns, conjunctions, interjections (e.g. 남자 ↔ 여자, 열다 ↔ 닫다, 빨리 ↔ 천천히, 구 = 아홉, 감사합니다 = 고맙습니다), with Uzbek meanings; click any of them (dotted underline) for its meaning, Uzbek translation and example sentences. Words that are not in the TOPIK lists are shown in **green**; clicking one shows all green words of that entry together in one popup, each with A1–C2 examples
- **Words not in the TOPIK lists** (all of them in topics 0001–0005, *TOPIK I · Words 1–150*; in every other TOPIK I and TOPIK II topic, the words that already have an entry — about 2,600 words so far): in the Korean example sentences, words that are in neither the TOPIK I nor the TOPIK II list have a green dotted underline. Clicking one opens a **Not in the Word List** popup with its part of speech, English and Uzbek meanings, synonyms and opposites, and A1–C2 example sentences with Uzbek translations. A synonym or opposite that is in the TOPIK lists links to its vocabulary entry; one that is not is **green** with a dotted underline and opens its own details (A1–C2 examples with Uzbek). Works on the topic page, in the random-word card and in the ★ Today list
- **Random word** card for quick review
- **★ Today** review list: press **☆ Today** on a word card to add the word. The **★ Today** button on the home page (with the number of words) opens the list: each word with its meaning, Uzbek translation, clickable synonyms/opposites, example sentences of the selected **A / B / C** groups with Uzbek, and its learning status. **× Remove** takes one word out, **Clear** empties the list, and **⧉ Copy URL** gives a link (`index.html?today=…`) that opens the same list on another device
- **☆ Completed topics:** press the star next to a topic number on the home page to mark the topic as completed; the star turns gold (★) and the card fades. Press it again to undo
- **⇄ Synonyms** and **文 Translate** buttons (home page and topic pages) show or hide the synonyms/opposites and the Uzbek translations of the example sentences, e.g. to test yourself. Both are on by default and remembered
- **Last word** bookmark: mark the word you stopped at with the *Last word* button on its card; the *⚑ Last word* button on the home page and on every topic page jumps straight back to it
- Light and dark theme

## Files
| File | Contents |
|---|---|
| `index.html` | Home page: topic list, TOPIK filter, search |
| `topic.html` | Word list for one topic, with level buttons A, B, C |
| `random.js` | Random-word card |
| `wordpopup.js` | Popup with the details of a synonym or opposite (topic pages and the random card) |
| `scroll.js` | Scroll-to-top / scroll-to-bottom buttons |
| `lastword.js` | *Last word* bookmark: the saved word and the buttons that jump to it |
| `today.js` | ★ Today review list: the ☆ Today buttons' storage and the list panel on the home page (Remove, Clear, Copy URL, shared links) |
| `toggles.js` | ⇄ Synonyms and 文 Translate show/hide buttons |
| `data.js` | Words: part of speech, English meaning, Uzbek translation, example sentence |
| `loader.js` | Loads a topic's file from `topics/` when a page needs it |
| `topics/NNNN.js` | One file per topic: example sentences (A1–C2), Uzbek translations, synonyms and opposites, words not in the TOPIK lists — generated, don't edit |
| `examples.js` | Source: Korean example sentences for levels A1–C2 |
| `examples_uz.js` | Source: Uzbek translations of the example sentences |
| `relations.js` | Source: synonyms and opposites of the words (every part of speech), with Uzbek meanings; words not in `data.js` also carry an English meaning and A1–C2 examples with Uzbek |
| `unlisted.js` | Source: words of the example sentences that are not in the TOPIK lists (all topics) — where they occur, and their details |
| `build_topics.py` | Splits the four source files into `topics/` |
| `test.js` | jsdom tests (`node test.js`) |

## Run locally
This is a static site. Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## Editing the data
The pages load only `data.js` and the one `topics/NNNN.js` file for the topic being shown, not the large source files.
After changing `examples.js`, `examples_uz.js`, `relations.js` or `unlisted.js`, regenerate the topic files:

```bash
python3 build_topics.py
```

## Saved in the browser
All study data stays in the browser's `localStorage`; nothing is sent anywhere.

| Key | What |
|---|---|
| `vocab-status` | Memorized / Weak / Need to Learn per word |
| `vocab-levels` | Selected example groups, e.g. `["A","C"]` |
| `vocab-today` | ★ Today list (word ids like `0001\|가게`) |
| `vocab-last-word` | The *Last word* |
| `vocab-done` | Completed topics |
| `vocab-related`, `vocab-translate` | ⇄ Synonyms / 文 Translate on or off |
| `vocab-topik`, `vocab-theme` | Selected TOPIK level, light/dark theme |
