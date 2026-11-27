// The Midnight Ledger — filtering, sorting, verdicts, hash routing.
// All figures are computed from app/data.js; nothing is hard-coded here
// except the verdict rules and the display wording.

(function () {
  "use strict";

  var grid = document.getElementById("grid");
  var rail = document.getElementById("rail");
  var chipsBox = document.getElementById("chips");
  var countLine = document.getElementById("countLine");
  var searchInput = document.getElementById("search");
  var storeFilter = document.getElementById("storeFilter");
  var minDiscount = document.getElementById("minDiscount");
  var sortBy = document.getElementById("sortBy");
  var browse = document.getElementById("browse");
  var detailWrap = document.getElementById("detailWrap");
  var detailBox = document.getElementById("detail");

  var state = { q: "", category: "All", store: "", min: 0, sort: "savings" };

  var BADGE_CLASS = {
    "Amazon": "badge-amazon", "Best Buy": "badge-bestbuy", "Walmart": "badge-walmart",
    "Target": "badge-target", "Costco": "badge-costco", "Kohl's": "badge-kohls",
    "Macy's": "badge-macys", "Ulta": "badge-ulta", "B&H": "badge-bh", "JCPenney": "badge-jcpenney"
  };

  function money(n) {
    var cents = Math.round(n * 100);
    var dollars = Math.floor(cents / 100);
    var rem = cents % 100;
    var whole = String(dollars).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return rem === 0 ? "$" + whole : "$" + whole + "." + (rem < 10 ? "0" + rem : rem);
  }

  function savedDollars(d) { return Math.round((d.was - d.sale) * 100) / 100; }

  function pctOff(d) { return Math.round((d.was - d.sale) / d.was * 100); }

  function verdictOf(d) {
    var pct = pctOff(d);
    var saved = savedDollars(d);
    if (pct >= 30 || saved >= 300) {
      return { label: "GENUINE", cls: "v-genuine", note: "A real drop \u2014 well below its usual price." };
    }
    if (pct >= 15) {
      return { label: "SOLID", cls: "v-solid", note: "A fair cut \u2014 meaningfully below its usual price." };
    }
    return { label: "WEAK", cls: "v-weak", note: "A small cut \u2014 check the saving, not the headline." };
  }

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function storeBadge(store) {
    return el("span", "badge " + (BADGE_CLASS[store] || ""), store);
  }

  function priceRow(d, big) {
    var row = el("div", "price-row");
    row.appendChild(el("span", "sale", money(d.sale)));
    row.appendChild(el("span", "was", money(d.was)));
    row.appendChild(el("span", "pct", "\u2212" + pctOff(d) + "%"));
    return row;
  }

  function verdictBlock(d) {
    var v = verdictOf(d);
    var wrap = document.createDocumentFragment();
    var line = el("div", "verdict");
    line.appendChild(el("span", "vchip " + v.cls, v.label));
    wrap.appendChild(line);
    wrap.appendChild(el("p", "vnote", v.note));
    return wrap;
  }

  function dealCard(d) {
    var card = el("article", "card");
    var top = el("div", "card-top");
    top.appendChild(storeBadge(d.store));
    top.appendChild(el("span", "cattag", d.category));
    card.appendChild(top);
    var h = el("h3");
    var link = el("a", null, d.name);
    link.href = "#/deal/" + d.id;
    h.appendChild(link);
    card.appendChild(h);
    card.appendChild(priceRow(d));
    card.appendChild(el("p", "save-line", "You save " + money(savedDollars(d))));
    card.appendChild(verdictBlock(d));
    card.appendChild(el("p", "salenote", STORES[d.store].note));
    card.appendChild(el("p", "checked", CHECKED_LABEL));
    var shop = el("a", "store-link", "View at " + d.store + " \u2197");
    shop.href = STORES[d.store].url;
    shop.target = "_blank";
    shop.rel = "noopener";
    card.appendChild(shop);
    return card;
  }

  function topFive() {
    return DEALS.slice().sort(function (a, b) {
      var diff = savedDollars(b) - savedDollars(a);
      return diff !== 0 ? diff : a.id - b.id;
    }).slice(0, 5);
  }

  function renderRail() {
    rail.textContent = "";
    topFive().forEach(function (d, i) {
      var card = el("a", "rail-card");
      card.href = "#/deal/" + d.id;
      card.appendChild(el("span", "rail-rank", "#" + (i + 1) + " BIGGEST SAVE"));
      card.appendChild(el("span", "rail-name", d.name));
      card.appendChild(el("span", "rail-save", "Save " + money(savedDollars(d))));
      card.appendChild(el("span", "rail-pct", "\u2212" + pctOff(d) + "% \u00b7 " + d.store));
      rail.appendChild(card);
    });
  }

  function renderChips() {
    chipsBox.textContent = "";
    ["All"].concat(CATEGORIES).forEach(function (cat) {
      var chip = el("button", "chip" + (state.category === cat ? " on" : ""), cat);
      chip.type = "button";
      chip.addEventListener("click", function () {
        state.category = cat;
        syncHash();
        renderAll();
      });
      chipsBox.appendChild(chip);
    });
  }

  function filteredDeals() {
    var q = state.q.trim().toLowerCase();
    var list = DEALS.filter(function (d) {
      if (q && d.name.toLowerCase().indexOf(q) === -1) return false;
      if (state.category !== "All" && d.category !== state.category) return false;
      if (state.store && d.store !== state.store) return false;
      if (pctOff(d) < state.min) return false;
      return true;
    });
    var sorts = {
      savings: function (a, b) { var x = savedDollars(b) - savedDollars(a); return x !== 0 ? x : a.id - b.id; },
      percent: function (a, b) { var x = pctOff(b) - pctOff(a); return x !== 0 ? x : savedDollars(b) - savedDollars(a); },
      newest: function (a, b) { return b.id - a.id; },
      price: function (a, b) { var x = a.sale - b.sale; return x !== 0 ? x : a.id - b.id; }
    };
    return list.sort(sorts[state.sort] || sorts.savings);
  }

  function renderGrid() {
    var list = filteredDeals();
    grid.textContent = "";
    if (list.length === 0) {
      grid.appendChild(el("p", "empty", "No deals match those filters yet \u2014 loosen the discount or clear the search."));
    } else {
      list.forEach(function (d) { grid.appendChild(dealCard(d)); });
    }
    countLine.textContent = "";
    var strong = el("strong", null, String(list.length));
    countLine.appendChild(strong);
    countLine.appendChild(document.createTextNode(" of " + DEALS.length + " deals shown \u00b7 sorted by " +
      (state.sort === "savings" ? "biggest dollar saving" :
       state.sort === "percent" ? "biggest discount %" :
       state.sort === "newest" ? "newest first" : "lowest sale price")));
  }

  function renderStats() {
    var totalCents = 0;
    var deepest = 0;
    var stores = {};
    DEALS.forEach(function (d) {
      totalCents += Math.round((d.was - d.sale) * 100);
      if (pctOff(d) > deepest) deepest = pctOff(d);
      stores[d.store] = true;
    });
    var nums = document.querySelectorAll("#stats .num");
    if (nums.length === 4) {
      nums[0].textContent = String(DEALS.length);
      nums[1].textContent = money(totalCents / 100);
      nums[2].textContent = deepest + "%";
      nums[3].textContent = String(Object.keys(stores).length);
    }
  }

  function renderDetail(id) {
    var d = null;
    DEALS.forEach(function (x) { if (x.id === id) d = x; });
    browse.hidden = true;
    detailWrap.hidden = false;
    detailBox.textContent = "";
    if (!d) {
      detailBox.appendChild(el("h2", null, "Deal not found"));
      detailBox.appendChild(el("p", null, "That deal is not in tonight\u2019s ledger. Head back to the full list."));
      return;
    }
    var top = el("div", "card-top");
    top.appendChild(storeBadge(d.store));
    top.appendChild(el("span", "cattag", d.category));
    detailBox.appendChild(top);
    detailBox.appendChild(el("h2", null, d.name));
    detailBox.appendChild(priceRow(d));
    detailBox.appendChild(el("p", "save-line", "You save " + money(savedDollars(d)) + " off the usual price"));
    detailBox.appendChild(verdictBlock(d));
    var facts = el("div", "facts");
    var f1 = el("p"); f1.appendChild(el("strong", null, "Store: ")); f1.appendChild(document.createTextNode(d.store)); facts.appendChild(f1);
    var f2 = el("p"); f2.appendChild(el("strong", null, "Sale: ")); f2.appendChild(document.createTextNode(STORES[d.store].note)); facts.appendChild(f2);
    var f3 = el("p"); f3.appendChild(el("strong", null, "Category: ")); f3.appendChild(document.createTextNode(d.category)); facts.appendChild(f3);
    var f4 = el("p"); f4.appendChild(el("strong", null, "Checked: ")); f4.appendChild(document.createTextNode(CHECKED_LABEL + " \u2014 sale price against the retailer\u2019s own page or a roundup naming the retailer.")); facts.appendChild(f4);
    var f5 = el("p"); f5.appendChild(el("strong", null, "Ledger entry: ")); f5.appendChild(document.createTextNode("Deal #" + d.id + " of " + DEALS.length)); facts.appendChild(f5);
    detailBox.appendChild(facts);
    var shop = el("a", "store-link", "View this deal at " + d.store + " \u2197");
    shop.href = STORES[d.store].url;
    shop.target = "_blank";
    shop.rel = "noopener";
    shop.style.marginTop = "18px";
    detailBox.appendChild(shop);
    window.scrollTo(0, 0);
  }

  function showBrowse() {
    browse.hidden = false;
    detailWrap.hidden = true;
  }

  function readHash() {
    var raw = window.location.hash || "";
    var m = raw.match(/^#\/deal\/(\d+)/);
    if (m) { renderDetail(parseInt(m[1], 10)); return; }
    var qIndex = raw.indexOf("?");
    if (qIndex !== -1) {
      var params = new URLSearchParams(raw.slice(qIndex + 1));
      state.q = params.get("q") || "";
      var cat = params.get("category") || "All";
      state.category = CATEGORIES.indexOf(cat) !== -1 ? cat : "All";
      state.store = params.get("store") || "";
      state.min = parseInt(params.get("min") || "0", 10) || 0;
      var sort = params.get("sort") || "savings";
      state.sort = ["savings", "percent", "newest", "price"].indexOf(sort) !== -1 ? sort : "savings";
    }
    showBrowse();
    searchInput.value = state.q;
    storeFilter.value = state.store;
    minDiscount.value = String(state.min);
    sortBy.value = state.sort;
    renderAll();
  }

  function syncHash() {
    var params = new URLSearchParams();
    if (state.q) params.set("q", state.q);
    if (state.category !== "All") params.set("category", state.category);
    if (state.store) params.set("store", state.store);
    if (state.min) params.set("min", String(state.min));
    if (state.sort !== "savings") params.set("sort", state.sort);
    var query = params.toString();
    var hash = "#/browse" + (query ? "?" + query : "");
    history.replaceState(null, "", hash);
  }

  function renderAll() {
    renderRail();
    renderChips();
    renderGrid();
  }

  // Store options, in the order the stores first appear in the ledger.
  var seenStores = [];
  DEALS.forEach(function (d) { if (seenStores.indexOf(d.store) === -1) seenStores.push(d.store); });
  seenStores.forEach(function (s) {
    var opt = el("option", null, s);
    opt.value = s;
    storeFilter.appendChild(opt);
  });

  searchInput.addEventListener("input", function () { state.q = searchInput.value; syncHash(); renderGrid(); });
  storeFilter.addEventListener("change", function () { state.store = storeFilter.value; syncHash(); renderGrid(); });
  minDiscount.addEventListener("change", function () { state.min = parseInt(minDiscount.value, 10) || 0; syncHash(); renderGrid(); });
  sortBy.addEventListener("change", function () { state.sort = sortBy.value; syncHash(); renderGrid(); });
  window.addEventListener("hashchange", readHash);

  renderStats();
  readHash();
})();
