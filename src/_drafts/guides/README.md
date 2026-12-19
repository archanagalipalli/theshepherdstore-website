# Guide drafts (not published)

These Markdown drafts are **not built** into the site and are **not in the sitemap**. `eleventy.config.js` ignores `src/_drafts/**`, and a test (`tests/seo.test.mjs`) fails if any draft text or URL appears in `_site`. No live page links to them. Internal links inside the drafts to `/guides/<slug>/` are placeholders that only resolve once the guides are published.

| # | File | Proposed title (<=60) | Meta description (<=155) | Slug | Target query |
| --- | --- | --- | --- | --- | --- |
| 1 | `what-is-the-cogat.md` | What Is the CogAT? A Parent's Guide | see front matter | `what-is-the-cogat` | what is the cogat test |
| 2 | `cogat-scores-explained.md` | CogAT Scores Explained: SAS, Percentile, Stanine | see front matter | `cogat-scores-explained` | cogat scores explained |
| 3 | `how-to-prepare-for-the-cogat.md` | How to Prepare Your Child for the CogAT, by Grade | see front matter | `how-to-prepare-for-the-cogat` | how to prepare for cogat |
| 4 | `nnat-vs-olsat.md` | NNAT vs OLSAT: What Is the Difference? | see front matter | `nnat-vs-olsat` | nnat vs olsat |

Proposed URLs: `https://theshepherdstore.com/guides/<slug>/`.

## What needs the owner's approval before publishing

1. **Read every draft for accuracy and voice.** They were written without access to the publishers' manuals. In particular please confirm:
   - the CogAT publisher wording ("Riverside Insights", trademark owner "Riverside Assessments, LLC") and that the CogAT is given from kindergarten through high school;
   - the score-scale statements in guide 2 (SAS centered on 100 with a typical spread of 16 points; stanine scale 1 to 9; age norms vs grade norms; combined scores);
   - the NNAT and OLSAT statements in guide 4 (four NNAT question types; OLSAT has a verbal and a nonverbal part; both published by Pearson; lettered levels, using the level labels already on the practice pages).
2. **Trademark and independence lines.** Each draft ends with the notice used on the practice pages. Approve the wording, and confirm that the "one trademark notice per page" rule still holds for guide pages (each guide carries exactly one, for its own test; guide 4 names NNAT and OLSAT in one notice).
3. **Page chrome.** Decide the layout (reuse `base.njk` with `brand: cognitakids`), the URL folder (`/guides/`), the breadcrumb (Home > Guides > title) and whether to add a guides index page and a sitemap entry.
4. **App links.** The drafts contain no App Store or app-availability claims. Keep it that way on NNAT/OLSAT guides. Decide whether guides 1-3 may carry the CogAT app promo strip.
5. **Internal linking.** Decide where live pages should link to the guides (for example a "Parent guides" row on the practice hubs). Nothing links to them yet.
6. **Cross-guide links.** Links such as `/guides/cogat-scores-explained/` assume the slugs above. Change them together if any slug changes.
7. **Authorship and review date.** Decide whether to show an author or "last reviewed" date.
8. **Facts deliberately left out** because they vary or could not be checked: district cut-offs, the number of questions or minutes per test, test dates, how any single district uses the results, and score gain claims.

To publish a draft later: move it out of `src/_drafts/`, give it `layout: base.njk`, `brand: cognitakids`, a `permalink`, a canonical URL and a share image (see `scripts/make-share-images.py`), and add it to the sitemap.
