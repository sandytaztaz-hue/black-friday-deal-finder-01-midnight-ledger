// The Midnight Ledger — dark boxed deal board.
// Hash routes: #/ (the board, with optional ?q=&cat=&store=&mindisc=&sort=)
// and #/deal/<id> (one deal, full details). No network at runtime: the
// deals live in data.js. window.__shotReady flips true once a view renders.

import { CHECKED_LABEL, CATEGORIES, DEALS, STORES } from './data.js';

const app = document.getElementById('app');
const statsEl = document.getElementById('stats');

const usd = (n) =>
  '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/\.00$/, '');
const usd2 = (n) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const saved = (d) => d.was - d.sale;
const pct = (d) => Math.round((1 - d.sale / d.was) * 100);
const escape = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const storeClass = (s) =>
  s.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '') === 'best-buy'
    ? 'best-buy'
    : s.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '') === 'b-h'
      ? 'bh'
      : s.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');
const storeUrl = (d) => STORES[d.store].search + encodeURIComponent(d.name);
const storeNote = (d) => STORES[d.store].note;

function verdict(d) {
  const p = pct(d);
  const s = saved(d);
  if (p >= 30 || s >= 300) return { label: 'GENUINE', cls: 'genuine', note: 'A real drop — well below its usual price.' };
  if (p >= 15) return { label: 'SOLID', cls: 'solid', note: 'A fair cut — meaningfully below its usual price.' };
  return { label: 'WEAK', cls: 'weak', note: 'A small cut — check the saving, not the headline.' };
}

function stats() {
  const totalSaved = DEALS.reduce((t, d) => t + saved(d), 0);
  const deepest = Math.max(...DEALS.map((d) => pct(d)));
  const stores = new Set(DEALS.map((d) => d.store)).size;
  return { count: DEALS.length, totalSaved, deepest, stores };
}

function renderStats() {
  const s = stats();
  statsEl.innerHTML = `
    <div><dt>Deals checked</dt><dd>${s.count}</dd></div>
    <div><dt>Total savings</dt><dd>${usd2(s.totalSaved)}</dd></div>
    <div><dt>Deepest discount</dt><dd>${s.deepest}%</dd></div>
    <div><dt>Stores</dt><dd>${s.stores}</dd></div>`;
}

function rail() {
  const top = [...DEALS].sort((a, b) => saved(b) - saved(a)).slice(0, 5);
  return `<section class="rail" aria-label="Biggest dollar savings">
    <h2>&#9733; Biggest savings tonight</h2>
    <p class="rail-sub">The five deals that save the most dollars — the ones to grab first.</p>
    <ol class="rail-list">
      ${top.map((d, i) => `<li>
        <span class="rail-rank">#${i + 1} &middot; saves ${usd(saved(d))}</span>
        <a class="rail-name" href="#/deal/${encodeURIComponent(d.id)}">${escape(d.name)}</a>
        <div class="rail-save">${usd(d.sale)} <span class="rail-price"><s>${usd(d.was)}</s> &middot; ${escape(d.store)}</span></div>
      </li>`).join('')}
    </ol>
  </section>`;
}

function card(d) {
  const v = verdict(d);
  const deep = pct(d) === stats().deepest;
  return `<li class="deal-box${deep ? ' deepest' : ''}">
    <div class="badges">
      <span class="store-badge ${storeClass(d.store)}">${escape(d.store)}</span>
      <span class="cat-tag">${escape(d.category)}</span>
      ${deep ? '<span class="pct-badge">Deepest cut</span>' : ''}
    </div>
    <h3 class="deal-name"><a href="#/deal/${encodeURIComponent(d.id)}">${escape(d.name)}</a></h3>
    <div class="price-row">
      <span class="sale-price">${usd(d.sale)}</span>
      <span class="was-price"><s>${usd(d.was)}</s> was</span>
      <span class="pct-badge">&minus;${pct(d)}%</span>
    </div>
    <p class="save-line">You save <strong>${usd(saved(d))}</strong> &middot; ${escape(CHECKED_LABEL)}</p>
    <div class="verdict">
      <span class="verdict-chip ${v.cls}">${v.label}</span>
      <p class="verdict-note">${escape(v.note)}</p>
    </div>
    <p class="sale-note">${escape(storeNote(d))}</p>
    <div class="deal-actions">
      <a class="btn gold" href="#/deal/${encodeURIComponent(d.id)}">Full details</a>
      <a class="btn" href="${escape(storeUrl(d))}" rel="noopener" target="_blank">Shop at ${escape(d.store)} &nearr;</a>
    </div>
  </li>`;
}

const SORTS = [
  ['saved', 'Biggest dollar saving'],
  ['pct', 'Biggest discount %'],
  ['newest', 'Newest first'],
  ['price', 'Lowest sale price'],
];

function parseHash() {
  const raw = location.hash.replace(/^#/, '');
  const [pathPart, queryPart] = raw.split('?');
  const q = new URLSearchParams(queryPart || '');
  return { path: pathPart || '/', q };
}

function applyFilters(list, f) {
  let out = list;
  if (f.q) {
    const needle = f.q.toLowerCase();
    out = out.filter((d) => `${d.name} ${d.store} ${d.category}`.toLowerCase().includes(needle));
  }
  if (f.cat && f.cat !== 'All') out = out.filter((d) => d.category === f.cat);
  if (f.store && f.store !== 'All') out = out.filter((d) => d.store === f.store);
  if (f.mindisc > 0) out = out.filter((d) => pct(d) >= f.mindisc);
  const sorted = [...out];
  if (f.sort === 'pct') sorted.sort((a, b) => pct(b) - pct(a) || saved(b) - saved(a));
  else if (f.sort === 'newest') sorted.sort((a, b) => b.n - a.n);
  else if (f.sort === 'price') sorted.sort((a, b) => a.sale - b.sale);
  else sorted.sort((a, b) => saved(b) - saved(a));
  return sorted;
}

function listView(f) {
  const shown = applyFilters(DEALS, f);
  const storeNames = Object.keys(STORES);
  return `${rail()}
  <section class="controls" aria-label="Find a deal">
    <div class="controls-row">
      <div class="field grow">
        <label for="q">Search deals</label>
        <input type="search" id="q" placeholder="Try &ldquo;MacBook&rdquo;, &ldquo;Dyson&rdquo;, &ldquo;LEGO&rdquo;&hellip;" value="${escape(f.q)}">
      </div>
      <div class="field">
        <label for="store">Store</label>
        <select id="store">
          <option value="All"${f.store === 'All' ? ' selected' : ''}>All stores</option>
          ${storeNames.map((s) => `<option${s === f.store ? ' selected' : ''}>${escape(s)}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label for="mindisc">Minimum discount</label>
        <select id="mindisc">
          ${[0, 20, 30, 50].map((m) => `<option value="${m}"${f.mindisc === m ? ' selected' : ''}>${m === 0 ? 'Any discount' : m + '% off or more'}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label for="sort">Sort by</label>
        <select id="sort">
          ${SORTS.map(([v, label]) => `<option value="${v}"${f.sort === v ? ' selected' : ''}>${label}</option>`).join('')}
        </select>
      </div>
    </div>
    <div class="chips" role="group" aria-label="Category">
      ${['All', ...CATEGORIES].map((c) => `<button type="button" class="chip" data-cat="${escape(c)}" aria-pressed="${f.cat === c}">${escape(c)}</button>`).join('')}
    </div>
    <p class="count-line">Showing <strong>${shown.length}</strong> of ${DEALS.length} deals &middot; sorted by ${escape(SORTS.find(([v]) => v === f.sort)[1]).toLowerCase()}</p>
  </section>
  <ul class="deals">
    ${shown.length ? shown.map(card).join('') : '<li class="empty">No deal matches those filters. Loosen the discount or clear the search and try again.</li>'}
  </ul>`;
}

function detailView(d) {
  const v = verdict(d);
  return `<p><a class="back-link" href="#/">&larr; Back to all ${DEALS.length} deals</a></p>
  <article class="detail-box">
    <div class="badges">
      <span class="store-badge ${storeClass(d.store)}">${escape(d.store)}</span>
      <span class="cat-tag">${escape(d.category)}</span>
      <span class="pct-badge">&minus;${pct(d)}%</span>
    </div>
    <h2>${escape(d.name)}</h2>
    <div class="detail-price-row">
      <span class="sale-price">${usd(d.sale)}</span>
      <span class="was-price"><s>${usd(d.was)}</s> usual price</span>
    </div>
    <p class="save-line">You save <strong>${usd(saved(d))}</strong> &mdash; that is ${pct(d)}% off the usual price.</p>
    <div class="verdict">
      <span class="verdict-chip ${v.cls}">${v.label}</span>
      <p class="verdict-note">${escape(v.note)}</p>
    </div>
    <dl class="detail-facts">
      <div><dt>Store</dt><dd>${escape(d.store)}</dd></div>
      <div><dt>Category</dt><dd>${escape(d.category)}</dd></div>
      <div><dt>Sale price</dt><dd class="gold">${usd(d.sale)}</dd></div>
      <div><dt>Usual price</dt><dd>${usd(d.was)}</dd></div>
      <div><dt>You save</dt><dd class="gold">${usd(saved(d))} (${pct(d)}% off)</dd></div>
      <div><dt>Verdict</dt><dd>${v.label} — ${escape(v.note)}</dd></div>
      <div><dt>Sale</dt><dd>${escape(storeNote(d))}</dd></div>
      <div><dt>Checked</dt><dd>${escape(CHECKED_LABEL)}</dd></div>
    </dl>
    <p class="sale-note">${escape(storeNote(d))} &middot; ${escape(CHECKED_LABEL)}.</p>
    <div class="deal-actions">
      <a class="btn gold" href="${escape(storeUrl(d))}" rel="noopener" target="_blank">Shop it at ${escape(d.store)} &nearr;</a>
      <a class="btn" href="#/">Back to all deals</a>
    </div>
  </article>`;
}

function missingView() {
  return `<div class="missing"><h2>Deal not found</h2>
  <p>There is no deal at this address. <a href="#/">See all ${DEALS.length} deals</a>.</p></div>`;
}

function currentFilters(q) {
  return {
    q: q.get('q') || '',
    cat: q.get('cat') || 'All',
    store: q.get('store') || 'All',
    mindisc: Number(q.get('mindisc') || 0),
    sort: SORTS.some(([v]) => v === q.get('sort')) ? q.get('sort') : 'saved',
  };
}

function syncHash(f) {
  const p = new URLSearchParams();
  if (f.q) p.set('q', f.q);
  if (f.cat !== 'All') p.set('cat', f.cat);
  if (f.store !== 'All') p.set('store', f.store);
  if (f.mindisc > 0) p.set('mindisc', String(f.mindisc));
  if (f.sort !== 'saved') p.set('sort', f.sort);
  const s = p.toString();
  history.replaceState(null, '', '#/' + (s ? '?' + s : ''));
}

function render() {
  window.__shotReady = false;
  renderStats();
  const { path, q } = parseHash();
  const match = path.match(/^\/deal\/([^/?]+)/);
  if (match) {
    const found = DEALS.find((d) => d.id === decodeURIComponent(match[1]));
    document.title = `${found ? found.name : 'Not found'} | The Midnight Ledger`;
    app.innerHTML = found ? detailView(found) : missingView();
  } else {
    document.title = 'The Midnight Ledger — 74 Real Black Friday Deals, Each Boxed, Priced and Verdicted';
    const f = currentFilters(q);
    app.innerHTML = listView(f);
    const search = app.querySelector('#q');
    const store = app.querySelector('#store');
    const mindisc = app.querySelector('#mindisc');
    const sort = app.querySelector('#sort');
    const rerender = () => {
      f.q = search.value.trim();
      f.store = store.value;
      f.mindisc = Number(mindisc.value);
      f.sort = sort.value;
      syncHash(f);
      render();
    };
    search.addEventListener('input', rerender);
    store.addEventListener('change', rerender);
    mindisc.addEventListener('change', rerender);
    sort.addEventListener('change', rerender);
    app.querySelectorAll('.chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        f.cat = chip.dataset.cat;
        syncHash(f);
        render();
      });
    });
  }
  window.scrollTo(0, 0);
  window.__shotReady = true;
}

window.addEventListener('hashchange', render);
render();
