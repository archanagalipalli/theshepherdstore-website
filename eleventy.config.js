// The Shepherd Store website, built with Eleventy (11ty). Pages live in src/, shared parts in
// src/_includes/, per-app details in src/_data/. `npm run build` writes the finished site to _site/,
// which GitHub Actions publishes to GitHub Pages (.github/workflows/pages.yml).
export default function (eleventyConfig) {
  // Files served as they are, from where they already live, at the same addresses as before.
  // (social/ is also used by the social media posting workflow: keep its paths.)
  for (const f of ['CNAME', '.nojekyll', 'favicon.svg', 'CognitaKids_CogAT_Grade2_Free_Sample.pdf', 'social']) {
    eleventyConfig.addPassthroughCopy(f);
  }
  // Images used by the pages (app icons): src/assets/ -> /assets/.
  eleventyConfig.addPassthroughCopy({ 'src/assets': 'assets' });
  return {
    dir: { input: 'src', output: '_site' },
    // Page bodies are plain HTML (front matter on top); only the layouts use Nunjucks.
    htmlTemplateEngine: false,
    markdownTemplateEngine: false,
    templateFormats: ['html', 'njk', 'md'],
  };
}
