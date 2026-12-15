import {imageURL} from '../resources.js';
export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
export const clone = selector => $(selector).content.firstElementChild.cloneNode(true);
export function el(tag, className = '', text = '') {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}
export function button(label, action, style = 'text') {
  const b = el('button', style, label);
  b.type = 'button';
  b.onclick = action;
  return b;
}
export function group(...children) {
  const box = el('div', 'actions');
  box.append(...children);
  return box;
}
export function art(path, className = '') {
  const img = el('img', className);
  img.alt = '';
  img.src = imageURL(path);
  return img;
}
export function options(select, pairs, selected = select.value) {
  select.replaceChildren(...pairs.map(([value, label]) => new Option(label, value)));
  if ([...select.options].some(o => o.value === selected)) select.value = selected;
}
export function segments(container, value, change) {
  for (const b of $$('button', container)) {
    b.setAttribute('aria-pressed', String(value === b.dataset.value));
    b.onclick = () => change(b.dataset.value);
  }
}
const normalize = text => text.trim().normalize('NFKC').toLowerCase();
export function matches(query, ...fields) {
  const q = normalize(query);
  return !q || fields.some(field => normalize(field).includes(q));
}
export function playerCard(player) {
  const card = el('div', 'player');
  card.append(el('strong', '', player.name), el('code', '', player.id));
  return card;
}
export function table(root, headings, records, page, go, row) {
  const pageSize = 15;
  const max = Math.ceil(records.length / pageSize);
  page = Math.max(1, Math.min(max, page));
  const start = (page - 1) * pageSize;
  const header = el('tr');
  header.append(...headings.map(name => el('th', '', name)));
  $('thead', root).replaceChildren(header);
  const body = $('tbody', root);
  body.replaceChildren();
  for (const record of records.slice(start, start + pageSize)) {
    const tr = body.insertRow();
    row(record).forEach((value, index) => {
      const td = tr.insertCell();
      td.dataset.label = headings[index];
      td.append(value);
    });
  }
  if (!records.length) {
    const cell = body.insertRow().insertCell();
    cell.colSpan = headings.length;
    cell.className = 'empty';
    cell.textContent = '没有符合条件的记录';
  }
  const jump = n => { go(n); window.scrollTo(0, 0); };
  const prev = button('上一页', () => jump(page - 1), '');
  const next = button('下一页', () => jump(page + 1), '');
  prev.disabled = page === 1;
  next.disabled = page >= max;
  const pager = $('.pager', root);
  pager.replaceChildren(el('small', '', '共 ' + records.length + ' 条'));
  if (max > 1) pager.append(prev, el('span', '', page + ' / ' + max), next);
  return page;
}

let timer;
export function notify(message, error = false) {
  const output = $('output');
  ((error && $('dialog[open]')) || document.body).append(output);
  output.textContent = message;
  output.classList.toggle('error', error);
  clearTimeout(timer);
  timer = setTimeout(() => { output.textContent = ''; }, 4500);
}
export function confirmAction(title, label, ...details) {
  const dialog = $('#confirmation');
  $('#confirm-title').textContent = title;
  $('#review').replaceChildren(...details);
  $('button[value="ok"]', dialog).textContent = label;
  dialog.returnValue = '';
  return new Promise(resolve => {
    dialog.onclose = () => resolve(dialog.returnValue === 'ok');
    dialog.showModal();
  });
}
for (const b of $$('[data-close]')) b.onclick = () => b.closest('dialog').close();
