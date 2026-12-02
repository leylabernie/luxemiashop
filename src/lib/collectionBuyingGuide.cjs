'use strict';

/**
 * Shared renderer for collection buying guides.
 *
 * Copy lives in `src/config/*BuyingGuide.json` and is consumed by both the
 * React pages (hand-rendered JSX from the same JSON) and the prerendered
 * crawler HTML produced here, so the two copies cannot drift.
 *
 * Copy edits belong in the JSON files, never in this module.
 */

const guides = {
  indowestern: require('../config/indowesternBuyingGuide.json'),
  sharara: require('../config/shararaBuyingGuide.json'),
};

const escapeHtml = (value) => String(value)
  .replace(/&/g, '&amp;')
  .replace(/"/g, '&quot;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;');

function renderBuyingGuideHtml(guide) {
  if (!guide?.intro || !Array.isArray(guide.sections)) {
    throw new Error('renderBuyingGuideHtml requires a guide with an intro and sections');
  }
  const sections = guide.sections
    .map((section) => `<h3>${escapeHtml(section.heading)}</h3>\n      <p>${escapeHtml(section.body)}</p>`)
    .join('\n      ');
  const links = guide.links
    .map((link) => `<li><a href="${escapeHtml(link.href)}">${escapeHtml(link.label)}</a></li>`)
    .join('');
  return `
      <p>${escapeHtml(guide.intro)}</p>
      ${sections}
      <h3>Keep comparing</h3>
      <ul>${links}</ul>
    `;
}

const renderIndowesternBuyingGuideHtml = () => renderBuyingGuideHtml(guides.indowestern);
const renderShararaBuyingGuideHtml = () => renderBuyingGuideHtml(guides.sharara);

module.exports = {
  guides,
  escapeGuideHtml: escapeHtml,
  renderBuyingGuideHtml,
  renderIndowesternBuyingGuideHtml,
  renderShararaBuyingGuideHtml,
};
