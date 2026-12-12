'use strict';

const search = document.getElementById('directory-search');
const sections = [...document.querySelectorAll('.directory-section')];
const links = new Map([...document.querySelectorAll('[data-directory-category-link]')].map(link => [link.hash.slice(1), link]));
const cards = sections.flatMap(section => [...section.querySelectorAll('[data-directory-card]')].map(node => ({
  node,
  text: (node.textContent + ' ' + node.dataset.directoryTe).toLocaleLowerCase().normalize('NFC')
})));

document.getElementById('directory-search-panel').hidden = false;
search.addEventListener('input', () => {
  const terms = search.value.toLocaleLowerCase().normalize('NFC').trim().split(/\s+/);
  let count = 0;
  for (const { node, text } of cards) {
    node.hidden = !terms.every(term => text.includes(term));
    if (!node.hidden) count++;
  }
  for (const section of sections) {
    section.hidden = !section.querySelector('[data-directory-card]:not([hidden])');
    links.get(section.id).hidden = section.hidden;
  }
  document.getElementById('directory-status').textContent = count
    ? `${count} calculator${count === 1 ? '' : 's'} found`
    : 'No calculators match your search.';
});
