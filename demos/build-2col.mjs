import { readFileSync, writeFileSync } from 'node:fs';

const tpl   = JSON.parse(readFileSync('E:/Saad/exo/single-post.json', 'utf8'));
const adHtml = readFileSync('E:/Saad/exo/demos/sidebar-ad.html', 'utf8'); // column version, no .exoad class

const content = tpl.content;

// 1. Find the container holding the article body (theme-post-content)
const idx = content.findIndex(c => JSON.stringify(c).includes('theme-post-content'));
if (idx < 0) throw new Error('post-content container not found');
const cont = content[idx];
const postWidget = cont.elements.find(e => e.widgetType === 'theme-post-content') || cont.elements[0];

// 2. Rebuild it as a 2-column row: [ article 66% ] [ ad sidebar 30%, sticky ]
content[idx] = {
  id: cont.id,
  settings: {
    flex_direction: 'row',
    flex_gap: { unit: 'px', size: 40, sizes: [], column: '40', row: '24' },
    flex_align_items: 'flex-start',
    content_width: 'boxed',
    width: { unit: 'px', size: 1140, sizes: [] }
  },
  elements: [
    { // LEFT: article
      id: 'a1b2c3d',
      settings: { width: { unit: '%', size: 66, sizes: [] }, _flex_grow: '1', _flex_shrink: '1', content_width: 'full' },
      elements: [ postWidget ],
      isInner: true, elType: 'container'
    },
    { // RIGHT: ad sidebar (sticky, hidden on mobile)
      id: 'b2c3d4e',
      settings: {
        width: { unit: '%', size: 30, sizes: [] }, _flex_grow: '0', _flex_shrink: '0', content_width: 'full',
        hide_mobile: 'hidden-mobile',
        position: '', // (kept default; sticky handled below)
        sticky: 'top', sticky_on: ['desktop', 'tablet'], sticky_offset: 100, sticky_parent: 'yes'
      },
      elements: [
        { id: 'c3d4e5f', settings: { html: adHtml }, elements: [], isInner: false, widgetType: 'html', elType: 'widget' }
      ],
      isInner: true, elType: 'container'
    }
  ],
  isInner: false, elType: 'container'
};

// 3. Drop the old hidden floating-ad container (it uses the .exoad class)
tpl.content = content.filter(c => !JSON.stringify(c).includes('exoad'));

writeFileSync('E:/Saad/exo/single-post-2col.json', JSON.stringify(tpl));

// 4. Report the resulting tree
const tree = tpl.content.map(c => {
  const kinds = (c.elements || []).map(e => e.widgetType || (e.elType + '[' + (e.elements||[]).map(x=>x.widgetType||x.elType).join(',') + ']')).join(' | ');
  return `  ${c.id} (${c.elType}, dir=${c.settings.flex_direction||'col'}) -> ${kinds}`;
}).join('\n');
console.log('Wrote single-post-2col.json\nTop-level containers:\n' + tree);
