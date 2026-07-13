import { readFileSync, writeFileSync } from 'node:fs';

const tpl    = JSON.parse(readFileSync('E:/Saad/exo/search-result.json', 'utf8'));
const adHtml = readFileSync('E:/Saad/exo/demos/sidebar-ad.html', 'utf8'); // column version

const content = tpl.content;

// 1. Find the container holding the search results loop (archive-posts)
const idx = content.findIndex(c => JSON.stringify(c).includes('archive-posts'));
if (idx < 0) throw new Error('archive-posts container not found');
const cont = content[idx];
const resultsWidget = cont.elements.find(e => e.widgetType === 'archive-posts') || cont.elements[0];

// 2. Rebuild as a 2-column row: [ results 66% ] [ ad 30%, sticky ] — widget settings preserved
content[idx] = {
  id: cont.id,
  settings: {
    flex_direction: 'row',
    flex_gap: { unit: 'px', size: 40, sizes: [], column: '40', row: '24' },
    flex_align_items: 'flex-start',
    content_width: 'boxed', width: { unit: 'px', size: 1140, sizes: [] }
  },
  elements: [
    { // LEFT: search results
      id: 'e1f2a3b',
      settings: { width: { unit: '%', size: 66, sizes: [] }, _flex_grow: '1', _flex_shrink: '1', content_width: 'full' },
      elements: [ resultsWidget ],
      isInner: true, elType: 'container'
    },
    { // RIGHT: ad sidebar (sticky, hidden on mobile)
      id: 'e2f3b4c',
      settings: {
        width: { unit: '%', size: 30, sizes: [] }, _flex_grow: '0', _flex_shrink: '0', content_width: 'full',
        hide_mobile: 'hidden-mobile',
        sticky: 'top', sticky_on: ['desktop', 'tablet'], sticky_offset: 100, sticky_parent: 'yes'
      },
      elements: [
        { id: 'e3f4c5d', settings: { html: adHtml }, elements: [], isInner: false, widgetType: 'html', elType: 'widget' }
      ],
      isInner: true, elType: 'container'
    }
  ],
  isInner: false, elType: 'container'
};

writeFileSync('E:/Saad/exo/search-result-2col.json', JSON.stringify(tpl));

const tree = tpl.content.map(c => {
  const kinds = (c.elements || []).map(e => e.widgetType || (e.elType + '[' + (e.elements||[]).map(x=>x.widgetType||x.elType).join(',') + ']')).join(' | ');
  return `  ${c.id} (${c.elType}, dir=${c.settings.flex_direction||'col'}) -> ${kinds || '(empty)'}`;
}).join('\n');
console.log('Wrote search-result-2col.json\n' + tree);
