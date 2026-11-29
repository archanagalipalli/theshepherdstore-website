# theshepherdstore.com

The Shepherd Store LLC website: the company home page and one section per app. Built with
[Eleventy](https://www.11ty.dev/) 3 and published to GitHub Pages by `.github/workflows/pages.yml`
on every push to `main` (Settings → Pages → Source must be **GitHub Actions**). If a build fails,
nothing is published and the last good version stays live.

## Addresses

| Address | Page | Source |
| --- | --- | --- |
| `/` | Company home: all our apps | `src/index.njk` (cards from `src/_data/apps.json`) |
| `/cognitakids/` | Cognita Kids | `src/cognitakids.html` |
| `/support/` | One contact form for every app (`?app=cognitakids` or `?app=buddypoints` picks the app) | `src/support.html` |
| `/privacy/` | Cognita Kids privacy policy (also covers this website) | `src/privacy.html` |
| `/terms/` | Terms and Conditions | `src/terms.html` |
| `/thanks/`, `/404.html` | After a form is sent; page not found | `src/thanks.html`, `src/404.html` |

**Never move or remove `/privacy/`, `/terms/`, `/support/` or `/`.** The Cognita Kids app (and every
build of it people still have), App Store Connect and Apple's review use them. The support form must
keep reading `?topic=` and `?details=` (the app's "Report a problem" → "Something else"). The publish
workflow fails if any of these pages is missing.

Also served as they are, from the repository root: `CNAME`, `favicon.svg`,
`CognitaKids_CogAT_Grade2_Free_Sample.pdf` and `social/` (used by the social media posting work).

## How pages are built

- `src/_includes/base.njk`: the one page frame (head, header, footer). A page picks its header with
  `brand:` in its front matter (`company` by default, or an app key from `src/_data/brands.json`).
- Page bodies are plain HTML after the front matter (`title`, `description`, `permalink`, `brand`).
- `src/_data/apps.json`: the apps on the home page, and the names in the footer's copyright line.

## Adding an app (e.g. Buddy Points: Reward Chart)

1. `src/_data/brands.json`: add its name, logo and menu; `src/_data/apps.json`: set its `url`.
2. `src/buddypoints.html` (permalink `/buddypoints/`) and `src/buddypoints-privacy.html`
   (permalink `/buddypoints/privacy/`), both with `brand: buddypoints`.
3. Support: add its common questions; the form already offers it. Terms: add its plans.
4. In App Store Connect use `https://theshepherdstore.com/buddypoints/privacy/` and
   `https://theshepherdstore.com/support/?app=buddypoints`.

## Working on it

    npm install
    npm run serve     # http://localhost:8080, rebuilds as you edit
    npm run build     # writes _site/
