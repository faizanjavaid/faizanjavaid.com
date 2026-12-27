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

function filterTools() {
  const words = normalize(search.value).split(' ');
  let visible = 0;
  for (const tool of tools) {
    const inCategory = selected === 'All' || selected === tool.category;
    tool.item.hidden = !inCategory || !words.every(word => tool.text.includes(word));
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
