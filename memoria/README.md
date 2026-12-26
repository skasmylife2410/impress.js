# Memoria Uniatlántico

Source for the Memoria Uniatlántico page, a public memory of the Universidad del Atlántico. It holds 87 years of milestones, eras and people, and an analysis of the student Consejo Académico group (2017–2026). The page is a single HTML file, published as a claude.ai artifact.

The page shows one view at a time, picked from the bar at the top:

- **Viaje** (journey): the year dial. Drag the needle, use the arrow keys or press play, and everything below follows the year: its milestones, era and people and, from 2017, the group month by month and day by day. It also holds the guided tours (an era or a topic, stop by stop) and a guess-the-year game.
- **Calendario**: every day of a year as a cell, stronger the more the group interacted that day. Arrow keys walk the days; a day opens with its posts, its hours and the same date in other years.
- **Explorar**: a search across all 104,060 saved posts, with filters by year, topic and format, the months a word was used in, and the words that mark each year.
- **Eras**: the seven eras in one sortable table, and a written analysis of one era next to another.
- **Personas**: each person as a line on the time axis.
- **Aportes**: contributions and personal lines.

The search bar also reads dates (`31 oct 2019`, `October 2019`, `1998`) and offers to open that day, month, year or calendar. Links like `#y1998`, `#m2019-10`, `#d2019-10-31`, `#calendario-2019` and `#eras-e6` open a place directly.

This folder is separate from impress.js and doesn't use it.

## What's here

| Path | What it is |
|---|---|
| `page/template.html` | The page: markup, styles, scripts and both languages (es/en). `build.js` puts the data in place of `__DATA__`. |
| `page/unslop.css` | A copy of the styles in `template.html`, from `/* Layout:` to `</style>`. Edit both; `contrast.js` reads this one. |
| `page/build.js` | Builds `page/Memoria.html` and the month files in `page/grupo/`. Removes phone numbers, emails and ID numbers first. |
| `tools/extract_consejo.py` | Workbook → `consejo/out/posts.jsonl` and `months.json`. Replaces tagged people with `[mención]`. |
| `tools/extract_comments.py` | Workbook → `consejo/out/comments_agg.json`. Classifies every comment; writes totals only, no comment text or names. |
| `tools/unbuild.js` | Recovers `page/data.json` from a built or published page. |
| `tools/keys.js` | Checks that every text string exists in both languages. |
| `tools/profile.py` | Lists the workbook's sheets and sizes. |
| `vtscan/vtscan.py` | VirusTotal check for contributions (aportes). Steps are in the file's docstring; `vtscan/test/` holds made-up inputs (`dump/`, `blobs/`). |
| `tools/build_extras.py` | The group's CSV export (posts and comments) → `consejo/out/`: photo ids (`media.json`), the replies under each post (`hilos/`), word counts by month (`words.json`) and the numbers for years and eras (`extras.json`). |
| `page/serve.js` | The local server the tests use: the page, `grupo/`, `hilos/` and `words.json`. |
| `page/x19/` | Patch 19 (v12), as written: the views, calendar, explorer, eras, tours and game. Already applied to `template.html`; edit `template.html` from now on. |
| `page/tm/` | Patch 18, the time machine, as written: markup, styles, script, strings and the patch script. They are already applied to `template.html`; edit `template.html` from now on. |
| `page/*.js` (the rest) | Tests and review tools; see below. `mock.js` stands in for the claude.ai runtime (database, user, uploads). |

## The data is not in this repository

This repository is public, so the archive's content stays out of it:

- **`page/data.json`**: the curated timeline, documents, people and the 2019–2020 posts. To recover it, read the published page with the artifact tools, then run `node tools/unbuild.js <page.html> page/data.json`. A page rebuilt from the recovered file is byte-for-byte identical.
- **The group workbook** (`consejo/`): the Consejo Académico export, kept in the owner's Google Drive.
- **The group's CSV export** (`posts-*.csv`, `comments-*.csv`): also in the owner's Google Drive. It has links to photos and videos, not the files.
- **`consejo/drop.txt`**: names and nicknames of people who are not public figures, one per line. `build_extras.py` keeps them out of the word lists and warns when the file is missing.
- **Build output**: `page/Memoria.html`, `page/grupo/*.json`, `page/hilos/*.json` and `page/words.json`.

## Build

```sh
pip install openpyxl
python3 -I tools/extract_consejo.py <workbook.xlsx> consejo/out
python3 -I tools/extract_comments.py <workbook.xlsx> consejo/out
python3 -I tools/build_extras.py <csv folder> consejo/out
node page/build.js          # → page/Memoria.html, page/grupo/YYYY-MM.json, page/hilos/, page/words.json
```

`build.js` works without the CSV step; the page then hides the threads, the word trends and the format filters.

Publish `page/Memoria.html` to the existing artifact URL and leave out `capabilities`; the stored database rules carry forward. The page fetches `grupo/`, `hilos/` and `words.json` by relative address, so publish them next to it (243 files; upload them again only when they change). To publish without the replies under posts, leave `hilos/` out and remove `hilos` from `extras.json` before building.

## Tests

The tests use Playwright with Chromium.

```sh
cd page
node testpage.js            # wraps Memoria.html for the tests below
node test15.js              # scrolling over the dial, inferred titles, Líneas personales, text hardening
node test18.js              # the time machine: dial, filters, eras, play, month → day, month search, deep links, day view
node test19.js              # v12: views and addresses, command bar, calendar, explorer, eras, lifelines, tours, game, threads
node vtqueue.js             # admin review queue with VirusTotal results
node audit2.js Memoria.html run   # es/en × dark/light × 1440/393/375/360, every view: overflow, clipped or colliding text, errors
node contrast.js            # text ≥ 4.5:1, chart marks ≥ 3:1, calendar levels, both themes
node ../tools/keys.js template.html
node perf.js Memoria.html   # load time, desktop and a throttled phone
```

`review.js`, `boards.js` and `board.js` make the current-vs-proposed review images; `specD.json` and `specP.json` are example board layouts.

## Privacy

- `build.js` removes phone numbers, emails and ID numbers from every text before it goes into the page.
- The workbook has no author or commenter names, and tagged people are replaced at extraction.
- The comment analysis publishes totals only.
- Replies under a post (`hilos/`) carry no names. `build_extras.py` replaces mentions with `[mención]`, removes phone numbers, emails and long numbers, and leaves out replies that only tag someone or that match its insult and accusation patterns; the page says how many were left out.
- Photos and videos are links to Facebook. The page stores no image from the group.
- The VirusTotal key is never stored here: the session's network proxy adds it to requests for www.virustotal.com.

## Credits

- Layout approach after [unslop](https://github.com/heydamir/unslop) by Damir Sokolovsky (CC BY 4.0).
- Fonts embedded in `template.html`: Archivo (Omnibus-Type), Doto (Óliver Lalan) and Departure Mono (Helena Zhang), all under the SIL Open Font License 1.1.
