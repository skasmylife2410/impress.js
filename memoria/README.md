# Memoria Uniatlántico

Source for the Memoria Uniatlántico page, a public memory of the Universidad del Atlántico. It holds 87 years of milestones, eras and people, and an analysis of the student Consejo Académico group (2017–2026). The page is a single HTML file, published as a claude.ai artifact.

The page is built around one instrument, the year dial: drag the needle, use the arrow keys or press play, and everything below follows the year. That covers its milestones, era and people and, from 2017, the group month by month and day by day, with the month's posts searchable. Links like `#y1998` or `#m2019-10` open a year or a month.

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
| `page/tm/` | Patch 18, the time machine, as written: markup, styles, script, strings and the patch script. They are already applied to `template.html`; edit `template.html` from now on. |
| `page/*.js` (the rest) | Tests and review tools; see below. `mock.js` stands in for the claude.ai runtime (database, user, uploads). |

## The data is not in this repository

This repository is public, so the archive's content stays out of it:

- **`page/data.json`**: the curated timeline, documents, people and the 2019–2020 posts. To recover it, read the published page with the artifact tools, then run `node tools/unbuild.js <page.html> page/data.json`. A page rebuilt from the recovered file is byte-for-byte identical.
- **The group workbook** (`consejo/`): the Consejo Académico export, kept in the owner's Google Drive.
- **Build output**: `page/Memoria.html` and `page/grupo/*.json`.

## Build

```sh
pip install openpyxl
python3 -I tools/extract_consejo.py <workbook.xlsx> consejo/out
python3 -I tools/extract_comments.py <workbook.xlsx> consejo/out
node page/build.js          # → page/Memoria.html, page/grupo/YYYY-MM.json
```

Publish `page/Memoria.html` to the existing artifact URL and leave out `capabilities`; the stored database rules carry forward. Upload `page/grupo/` again only when the month files change.

## Tests

The tests use Playwright with Chromium.

```sh
cd page
node testpage.js            # wraps Memoria.html for the tests below
node test15.js              # scrolling over the dial, inferred titles, Líneas personales, text hardening
node test18.js              # the time machine: dial, filters, eras, play, month → day, month search, deep links, day view
node vtqueue.js             # admin review queue with VirusTotal results
node audit2.js Memoria.html run   # es/en × dark/light × 1440/393/375/360: overflow, clipped text, errors
node contrast.js            # text ≥ 4.5:1, chart marks ≥ 3:1, both themes
node ../tools/keys.js template.html
node perf.js Memoria.html   # load time, desktop and a throttled phone
```

`review.js`, `boards.js` and `board.js` make the current-vs-proposed review images; `specD.json` and `specP.json` are example board layouts.

## Privacy

- `build.js` removes phone numbers, emails and ID numbers from every text before it goes into the page.
- The workbook has no author or commenter names, and tagged people are replaced at extraction.
- The comment analysis publishes totals only.
- The VirusTotal key is never stored here: the session's network proxy adds it to requests for www.virustotal.com.

## Credits

- Layout approach after [unslop](https://github.com/heydamir/unslop) by Damir Sokolovsky (CC BY 4.0).
- Fonts embedded in `template.html`: Archivo (Omnibus-Type), Doto (Óliver Lalan) and Departure Mono (Helena Zhang), all under the SIL Open Font License 1.1.
