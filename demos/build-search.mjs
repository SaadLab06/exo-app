import { readFileSync, writeFileSync } from 'node:fs';

const adHtml = readFileSync('E:/Saad/exo/demos/sidebar-ad.html', 'utf8'); // column version

const tpl = {
  content: [
    { // 1. Search title: "Résultats de recherche pour : …"
      id: '7a1c001', settings: [], isInner: false, elType: 'container',
      elements: [
        {
          id: '7a1c002',
          settings: {
            align: 'center',
            typography_typography: 'custom', typography_font_family: 'Orbitron', typography_font_weight: '600',
            _margin: { unit: 'px', top: '40', right: '0', bottom: '30', left: '0', isLinked: false }
          },
          elements: [], isInner: false, widgetType: 'theme-archive-title', elType: 'widget'
        }
      ]
    },
    { // 2. Row: results (66%) + sticky ad (30%)
      id: '7b2d001',
      settings: {
        flex_direction: 'row',
        flex_gap: { unit: 'px', size: 40, sizes: [], column: '40', row: '24' },
        flex_align_items: 'flex-start',
        content_width: 'boxed', width: { unit: 'px', size: 1140, sizes: [] }
      },
      isInner: false, elType: 'container',
      elements: [
        { // LEFT: search results loop
          id: '7b2d002',
          settings: { width: { unit: '%', size: 66, sizes: [] }, _flex_grow: '1', _flex_shrink: '1', content_width: 'full' },
          isInner: true, elType: 'container',
          elements: [
            { id: '7b2d003', settings: { classic_columns: '1' }, elements: [], isInner: false, widgetType: 'archive-posts', elType: 'widget' }
          ]
        },
        { // RIGHT: ad sidebar (sticky, hidden on mobile)
          id: '7b2d004',
          settings: {
            width: { unit: '%', size: 30, sizes: [] }, _flex_grow: '0', _flex_shrink: '0', content_width: 'full',
            hide_mobile: 'hidden-mobile',
            sticky: 'top', sticky_on: ['desktop', 'tablet'], sticky_offset: 100, sticky_parent: 'yes'
          },
          isInner: true, elType: 'container',
          elements: [
            { id: '7b2d005', settings: { html: adHtml }, elements: [], isInner: false, widgetType: 'html', elType: 'widget' }
          ]
        }
      ]
    }
  ],
  page_settings: {},
  version: '0.4',
  title: 'Search Results',
  type: 'search-results'
};

writeFileSync('E:/Saad/exo/search-results.json', JSON.stringify(tpl));
console.log('Wrote search-results.json; top-level containers:', tpl.content.length);
