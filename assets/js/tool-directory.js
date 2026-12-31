'use strict';

const filters = document.querySelector('#filters');
const search = document.querySelector('#search');
const categories = filters.querySelector('.categories');
const status = filters.querySelector('[role="status"]');
const clearFilters = document.querySelector('#clear');
const normalize = value => value.toLowerCase().replace(/[-\s]+/g, ' ').trim();
const tools = Array.from(document.querySelectorAll('#tools li'), item => ({
  item,
  category: item.dataset.category || 'Other',
  text: normalize([item.querySelector('a').textContent, item.querySelector('p')?.textContent,
    item.dataset.category, item.dataset.keywords].join(' '))
}));
let selected = 'All';

// Match financial abbreviations as words so FTE does not match "after".
const acronyms = new Set(['fte', 'arr', 'mrr', 'arpu', 'ltv', 'cac', 'nrr', 'grr']);

function filterTools() {
  const words = normalize(search.value).split(' ');
  const terms = words.map(word => acronyms.has(word) ? new RegExp('\\b' + word + '\\b') : word);
  let visible = 0;
  for (const tool of tools) {
    const inCategory = selected === 'All' || selected === tool.category;
    const matches = terms.every(term => typeof term === 'string' ? tool.text.includes(term) : term.test(tool.text));
    tool.item.hidden = !inCategory || !matches;
    if (!tool.item.hidden) visible++;
  }
  for (const button of categories.children) {
    button.setAttribute('aria-pressed', String(button.textContent === selected));
  }
  status.textContent = visible ? visible + ' of ' + tools.length + ' tools' : 'No matching tools';
  clearFilters.hidden = selected === 'All' && !search.value;
}

for (const category of new Set(['All', ...tools.map(tool => tool.category)])) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = category;
  button.addEventListener('click', () => {
    selected = category;
    filterTools();
  });
  categories.append(button);
}

search.addEventListener('input', filterTools);
clearFilters.addEventListener('click', () => {
  selected = 'All';
  search.value = '';
  filterTools();
  search.focus();
});
filters.hidden = false;
filterTools();
