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
- **TOPIK I / TOPIK II filter** and a **search** across both levels: Korean words, English meanings and Uzbek translations
- **CEFR example sentences (A1–C2)** for every word, each with an **Uzbek translation**; the **A / B / C** buttons show both levels of a group (A = A1 + A2) and can be combined (A + C)
- **Synonyms and opposites** for nouns, verbs, adjectives, adverbs and the other parts of speech: determiners, expressions, numerals, counters, pronouns, conjunctions, interjections (e.g. 남자 ↔ 여자, 열다 ↔ 닫다, 빨리 ↔ 천천히, 구 = 아홉, 감사합니다 = 고맙습니다), with Uzbek meanings; click any of them (dotted underline) for its meaning, Uzbek translation and example sentences. Words that are not in the TOPIK lists are shown in **green**; clicking one shows all green words of that entry together in one popup, each with A1–C2 examples
- **Random word** card for quick review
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
| `data.js` | Words: part of speech, English meaning, Uzbek translation, example sentence |
| `loader.js` | Loads a topic's file from `topics/` when a page needs it |
| `topics/NNNN.js` | One file per topic: example sentences (A1–C2), Uzbek translations, synonyms and opposites — generated, don't edit |
| `examples.js` | Source: Korean example sentences for levels A1–C2 |
| `examples_uz.js` | Source: Uzbek translations of the example sentences |
| `relations.js` | Source: synonyms and opposites of the words (every part of speech), with Uzbek meanings; words not in `data.js` also carry an English meaning and A1–C2 examples with Uzbek |
| `build_topics.py` | Splits the three source files into `topics/` |
| `test.js` | jsdom tests (`node test.js`) |

## Run locally
This is a static site. Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## Editing the data
The pages load only `data.js` and the one `topics/NNNN.js` file for the topic being shown, not the large source files.
After changing `examples.js`, `examples_uz.js` or `relations.js`, regenerate the topic files:

```bash
python3 build_topics.py
```
