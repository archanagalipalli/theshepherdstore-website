# theshepherdstore.com

The Shepherd Store LLC website: the company home page and one section per app. Built with
[Eleventy](https://www.11ty.dev/) 3 and published to GitHub Pages by `.github/workflows/pages.yml`
on every push to `main` (Settings → Pages → Source must be **GitHub Actions**). If a build fails,
nothing is published and the last good version stays live.

## Addresses

| Address | Page | Source |
| --- | --- | --- |
| `/` | Company home: all our apps | `src/index.njk` (cards from `src/_data/apps.json`) |
| `/cognitakids/` | Cognita Kids | `src/cognitakids/index.html` |
| `/cognitakids/privacy/`, `/cognitakids/terms/` | Cognita Kids privacy policy and terms | text in `src/_includes/cognitakids/` |
| `/buddypoints/` | Buddy Points: Reward Chart (coming soon) | `src/buddypoints/index.html` |
| `/buddypoints/privacy/`, `/buddypoints/terms/` | Placeholders until its policy and terms are written | `src/buddypoints/` |
| `/support/` | One contact form for every app (`?app=cognitakids` or `?app=buddypoints` picks the app) | `src/support.html` |
| `/cognitakids/support/`, `/buddypoints/support/` | Open `/support/` with that app picked | `src/<app>/support.njk` |
| `/privacy/`, `/terms/` | The Cognita Kids privacy policy and terms (same text as `/cognitakids/…`), with a pointer to Buddy Points | `src/privacy.njk`, `src/terms.njk` |
| `/sampler/`, `/sampler/thanks/` | Sign-up form for the free monthly printable sampler (the link printed in the packets), and its thank-you page. Sign-ups arrive by email through Web3Forms with the subject "Free sampler sign-up" | `src/sampler.html`, `src/sampler-thanks.html` |
| `/thanks/`, `/404.html` | After a form is sent; page not found | `src/thanks.html`, `src/404.html` |

**Never move or remove `/privacy/`, `/terms/`, `/support/` or `/`, and keep `/privacy/` and `/terms/`
showing the Cognita Kids text.** The Cognita Kids app (and every build of it people still have), App
Store Connect and Apple's review use them. The support form must keep reading `?topic=` and `?details=`
(the app's "Report a problem" → "Something else"). The publish workflow fails if any page is missing.

Also served as they are, from the repository root: `CNAME`, `favicon.svg`,
`CognitaKids_CogAT_Grade2_Free_Sample.pdf` and `social/` (used by the social media posting work).

## How pages are built

- `src/_includes/base.njk`: the one page frame (head, header, footer). A page picks its header with
  `brand:` in its front matter (`company` by default, or an app key from `src/_data/brands.json`).
- Page bodies are plain HTML after the front matter (`title`, `description`, `permalink`, `brand`).
- `src/_data/apps.json`: the apps on the home page, and the names in the footer's copyright line.

## Adding or finishing an app

1. `src/_data/brands.json`: name, logo, menu and footer links; `src/_data/apps.json`: home page card.
2. A folder `src/<app>/` with its page, privacy policy, terms and support shortcut (`brand: <app>`).
3. `src/support.html`: add it to "Which app or product?", the `apps` list in the script, and its
   common questions.
4. In App Store Connect use `https://theshepherdstore.com/<app>/privacy/` and
   `https://theshepherdstore.com/support/?app=<app>`.

**Buddy Points before launch:** replace the placeholder privacy policy and terms with the real ones
(what the app stores and where, purchases, anything sent off the phone), and add its App Store link.

## Working on it

    npm install
    npm run serve     # http://localhost:8080, rebuilds as you edit
    npm run build     # writes _site/
