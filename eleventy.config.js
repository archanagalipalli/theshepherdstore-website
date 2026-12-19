// The Shepherd Store website, built with Eleventy (11ty). Pages live in src/, shared parts in
// src/_includes/, per-app details in src/_data/. `npm run build` writes the finished site to _site/,
// which GitHub Actions publishes to GitHub Pages (.github/workflows/pages.yml).
import seo from './src/_lib/seo.cjs';
import { sampleQuestions } from './src/_lib/sample-questions.mjs';

export default function (eleventyConfig) {
  // SEO helpers: share images, JSON-LD, FAQ, and the static sample-questions section (see src/_lib/).
  eleventyConfig.addFilter('shareMeta', seo.shareMeta);
  eleventyConfig.addFilter('breadcrumbLd', seo.breadcrumbLd);
  eleventyConfig.addFilter('faqFor', seo.faqFor);
  eleventyConfig.addFilter('faqLd', seo.faqLd);
  eleventyConfig.addFilter('sampleQuestions', sampleQuestions);
  // Files served as they are, from where they already live, at the same addresses as before.
  // (social/ is also used by the social media posting workflow: keep its paths.)
  for (const f of ['CNAME', '.nojekyll', 'favicon.svg', 'CognitaKids_CogAT_Grade2_Free_Sample.pdf', 'social']) {
    eleventyConfig.addPassthroughCopy(f);
  }
  // Images used by the pages (app icons): src/assets/ -> /assets/.
  eleventyConfig.addPassthroughCopy({ 'src/assets': 'assets' });
  // Unpublished drafts (guide pages awaiting owner approval) are never built.
  eleventyConfig.ignores.add('src/_drafts/**');
  return {
    dir: { input: 'src', output: '_site' },
    // Page bodies are plain HTML (front matter on top); only the layouts use Nunjucks.
    htmlTemplateEngine: false,
    markdownTemplateEngine: false,
    templateFormats: ['html', 'njk', 'md'],
  };
}
