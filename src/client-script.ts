/**
 * Small inline script for client-side filtering in the generated static HTML.
 */
export function clientScript(): string {
  return `
const input = document.querySelector('#filter');
const cards = [...document.querySelectorAll('[data-search]')];
const sections = [...document.querySelectorAll('[data-section]')];
const status = document.querySelector('#filter-status');
const clearButton = document.querySelector('#clear-filter');

function updateFilter() {
  const query = input.value.trim().toLowerCase();
  let visibleCards = 0;

  for (const card of cards) {
    const matches = !query || card.dataset.search.includes(query);
    card.classList.toggle('is-hidden', !matches);
    if (matches) visibleCards += 1;
  }

  for (const section of sections) {
    section.classList.toggle('is-hidden', query && !section.querySelector('[data-search]:not(.is-hidden)'));
  }

  clearButton.hidden = !query;
  status.textContent = query
    ? \`Showing \${visibleCards} of \${cards.length} catalog entries\`
    : \`Showing all \${cards.length} catalog entries\`;
}

input?.addEventListener('input', () => {
  updateFilter();
});
clearButton?.addEventListener('click', () => {
  input.value = '';
  input.focus();
  updateFilter();
});
updateFilter();
`;
}
