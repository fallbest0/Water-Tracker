// Water Tracker α1.0.1 — all data stays in this browser (localStorage).
(function () {
  'use strict';

  var STORE_KEY = 'wt-data';
  var THEME_KEY = 'wt-theme';
  var REMIND_AFTER_MIN = 60;
  var RING_LEN = 552.92;

  var $ = function (id) { return document.getElementById(id); };

  // ---------- storage ----------
  function defaultSlots() {
    return [{ title: 'Glass', amount: 8 }, { title: 'Mug', amount: 12 }, { title: 'Bottle', amount: 16.9 }];
  }
  function load() {
    try {
      var d = JSON.parse(localStorage.getItem(STORE_KEY));
      if (d && Array.isArray(d.entries)) {
        return { goal: d.goal || 85, entries: d.entries, dismissedAt: d.dismissedAt || 0,
          slots: Array.isArray(d.slots) && d.slots.length === 3 ? d.slots : defaultSlots() };
      }
    } catch (e) {}
    return { goal: 85, entries: [], dismissedAt: 0, slots: defaultSlots() };
  }
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {}
  }
  var state = load();

  // ---------- helpers ----------
  function dayKey(t) { var d = new Date(t); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function startOfDay(t) { var d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }
  function round1(n) { return Math.round(n * 10) / 10; }
  function fmtTime(t) {
    return new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }
  function todayEntries() {
    var k = dayKey(Date.now());
    return state.entries.filter(function (e) { return dayKey(e.at) === k; });
  }
  function totalFor(entries) { return round1(entries.reduce(function (s, e) { return s + e.amount; }, 0)); }

  // ---------- theme ----------
  function currentTheme() { return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'; }
  function applyTheme(t) {
    document.documentElement.dataset.theme = t;
    $('theme-text').textContent = t === 'dark' ? 'Light' : 'Dark';
    $('theme-btn').setAttribute('aria-label', t === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = t === 'dark' ? '#0A1626' : '#F3F7FB';
  }
  $('theme-btn').addEventListener('click', function () {
    var t = currentTheme() === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(THEME_KEY, t); } catch (e) {}
    applyTheme(t);
  });

  // ---------- routing ----------
  function route() {
    var view = location.hash === '#history' ? 'history' : 'today';
    $('view-today').hidden = view !== 'today';
    $('view-history').hidden = view !== 'history';
    $(view === 'today' ? 'tab-today' : 'tab-history').setAttribute('aria-current', 'page');
    $(view === 'today' ? 'tab-history' : 'tab-today').removeAttribute('aria-current');
    document.title = 'Water Tracker';
    render();
  }
  window.addEventListener('hashchange', route);

  // ---------- today ----------
  function renderToday() {
    var now = Date.now();
    var goal = state.goal;
    var entries = todayEntries().sort(function (a, b) { return b.at - a.at; });
    var total = totalFor(entries);
    var left = round1(goal - total);

    $('today-date').textContent = new Date(now).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
    $('goal-btn-text').textContent = 'Goal ' + goal + ' oz';
    $('goal-btn').setAttribute('aria-label', 'Daily goal ' + goal + ' oz, edit');
    $('total').textContent = total + ' oz';
    $('of-goal').textContent = 'of ' + goal + ' oz · ' + Math.round(total / goal * 100) + '%';
    $('ring').setAttribute('aria-label', total + ' of ' + goal + ' ounces');
    $('ring-fill').setAttribute('stroke-dashoffset', (RING_LEN * (1 - Math.min(total / goal, 1))).toFixed(2));
    $('message').textContent = left > 0
      ? left + ' oz to go — about ' + Math.ceil(left / 8) + ' more 8 oz glasses.'
      : 'Goal reached. Nicely done!';

    // reminder
    var last = entries.length ? entries[0].at : startOfDay(now);
    var since = Math.floor((now - Math.max(last, state.dismissedAt)) / 60000);
    var show = left > 0 && since >= REMIND_AFTER_MIN;
    $('reminder').hidden = !show;
    if (show) {
      var ago = Math.floor((now - last) / 60000);
      var agoText = ago >= 60 ? Math.floor(ago / 60) + ' h ' + (ago % 60) + ' min' : ago + ' min';
      $('reminder-text').textContent = entries.length ? 'Last drink ' + agoText + ' ago.' : 'No drinks logged yet today.';
    }

    renderSlots();

    // log
    var list = $('log-list');
    list.textContent = '';
    entries.forEach(function (e) {
      var li = document.createElement('li');
      var time = document.createElement('span'); time.className = 'l-time'; time.textContent = fmtTime(e.at);
      var title = document.createElement('span'); title.className = 'l-title'; title.textContent = e.title;
      var amt = document.createElement('span'); amt.className = 'l-amt'; amt.textContent = e.amount + ' oz';
      var btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'l-remove'; btn.dataset.id = e.id;
      btn.title = 'Double-click to remove';
      btn.setAttribute('aria-label', 'Remove ' + e.title + ' (press twice)');
      btn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
      li.append(time, title, amt, btn);
      list.appendChild(li);
    });
    $('log-empty').hidden = entries.length > 0;
  }

  // Remove needs two presses: a quick double-click/double-tap, or press, then confirm.
  var armedTimer = null;
  function disarm(btn) {
    btn.classList.remove('armed');
    btn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
  }
  $('log-list').addEventListener('click', function (ev) {
    var btn = ev.target.closest('.l-remove');
    if (!btn) return;
    if (btn.classList.contains('armed')) {
      clearTimeout(armedTimer);
      var id = btn.dataset.id;
      state.entries = state.entries.filter(function (e) { return String(e.id) !== id; });
      save(); render();
      return;
    }
    document.querySelectorAll('.l-remove.armed').forEach(disarm);
    btn.classList.add('armed');
    btn.textContent = 'Remove?';
    clearTimeout(armedTimer);
    armedTimer = setTimeout(function () { disarm(btn); }, 2500);
  });

  // ---------- history ----------
  function renderHistory() {
    var goal = state.goal;
    var today = startOfDay(Date.now());
    var days = [];
    for (var i = 6; i >= 0; i--) {
      var d = new Date(today); d.setDate(d.getDate() - i);
      var k = dayKey(d.getTime());
      var total = totalFor(state.entries.filter(function (e) { return dayKey(e.at) === k; }));
      days.push({ date: d, total: total });
    }
    var fmtD = function (d) { return d.toLocaleDateString([], { month: 'short', day: 'numeric' }); };
    $('week-range').textContent = fmtD(days[0].date) + ' – ' + fmtD(days[6].date);
    $('chart-goal').textContent = 'Goal ' + goal + ' oz';

    var chart = $('chart');
    chart.querySelectorAll('.col').forEach(function (n) { n.remove(); });
    var labels = $('chart-labels');
    labels.textContent = '';
    days.forEach(function (day) {
      var col = document.createElement('div');
      col.className = 'col';
      col.style.cssText = 'display:flex;align-items:flex-end;height:180px';
      var bar = document.createElement('div');
      bar.className = 'bar' + (day.total >= goal ? ' met' : '');
      bar.style.height = Math.round(Math.min(day.total / goal, 1.18) * 150) + 'px';
      bar.setAttribute('role', 'img');
      bar.setAttribute('aria-label', day.date.toLocaleDateString([], { weekday: 'long' }) + ': ' + day.total + ' oz');
      col.appendChild(bar);
      chart.appendChild(col);
      var lab = document.createElement('span');
      lab.textContent = day.date.toLocaleDateString([], { weekday: 'short' });
      labels.appendChild(lab);
    });

    var sum = days.reduce(function (s, d) { return s + d.total; }, 0);
    var met = days.filter(function (d) { return d.total >= goal; }).length;
    // Streak: consecutive goal days ending today (or yesterday if today isn't met yet).
    var streak = 0;
    for (var j = days[6].total >= goal ? 6 : 5; j >= 0 && days[j].total >= goal; j--) streak++;
    $('stat-avg').textContent = Math.round(sum / 7) + ' oz';
    $('stat-met').textContent = met + ' / 7';
    $('stat-streak').textContent = streak + (streak === 1 ? ' day' : ' days');
  }

  function render() {
    if (!$('view-today').hidden) renderToday();
    if (!$('view-history').hidden) renderHistory();
  }

  // ---------- sheets ----------
  var lastFocus = null;
  function openSheet(id, focusId) {
    lastFocus = document.activeElement;
    $(id).hidden = false;
    setTimeout(function () { $(focusId).focus(); }, 0);
  }
  function closeSheet(id) {
    $(id).hidden = true;
    if (lastFocus) lastFocus.focus();
  }
  document.querySelectorAll('.scrim').forEach(function (scrim) {
    scrim.addEventListener('click', function (ev) {
      if (ev.target === scrim || ev.target.closest('[data-close]')) closeSheet(scrim.id);
    });
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Escape') return;
    ['drink-sheet', 'goal-sheet'].forEach(function (id) { if (!$(id).hidden) closeSheet(id); });
  });

  // quick-action slots: tap once to log; Edit (or an empty slot) opens setup
  var editing = false;
  var editingSlot = -1;
  var flash = {};
  var PENCIL = '<svg class="s-edit" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
  function renderSlots() {
    var wrap = $('slots');
    wrap.textContent = '';
    state.slots.forEach(function (slot, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.dataset.i = i;
      var amt = document.createElement('span'); amt.className = 's-amt';
      var t = document.createElement('span'); t.className = 's-title';
      if (!slot) {
        b.className = 'slot empty';
        amt.textContent = '+ Set up';
        t.textContent = 'Slot ' + (i + 1);
        b.setAttribute('aria-label', 'Set up quick action ' + (i + 1));
      } else {
        b.className = 'slot' + (editing ? ' editing' : '') + (flash[i] ? ' added' : '');
        amt.textContent = flash[i] ? 'Added' : '+' + slot.amount + ' oz';
        t.textContent = slot.title;
        b.setAttribute('aria-label', editing ? 'Edit ' + slot.title : 'Log ' + slot.title + ', ' + slot.amount + ' oz');
        if (editing) b.insertAdjacentHTML('beforeend', PENCIL);
      }
      b.prepend(amt, t);
      wrap.appendChild(b);
    });
    $('quick-edit').textContent = editing ? 'Done' : 'Edit';
    $('quick-edit').setAttribute('aria-pressed', String(editing));
  }
  $('quick-edit').addEventListener('click', function () { editing = !editing; renderSlots(); });
  $('slots').addEventListener('click', function (ev) {
    var b = ev.target.closest('.slot');
    if (!b) return;
    var i = Number(b.dataset.i);
    var slot = state.slots[i];
    if (!slot || editing) { openSlot(i); return; }
    state.entries.push({
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      at: Date.now(), title: slot.title, amount: slot.amount
    });
    save();
    flash[i] = true;
    render();
    setTimeout(function () { flash[i] = false; renderSlots(); }, 900);
  });
  function openSlot(i) {
    editingSlot = i;
    var slot = state.slots[i];
    $('drink-title').textContent = 'Quick action ' + (i + 1);
    $('drink-name').value = slot ? slot.title : '';
    $('drink-amount').value = slot ? slot.amount : '';
    $('drink-error').hidden = true;
    $('slot-clear').hidden = !slot;
    openSheet('drink-sheet', 'drink-name');
  }
  $('drink-amount').addEventListener('input', function () { $('drink-error').hidden = true; });
  $('slot-clear').addEventListener('click', function () {
    state.slots[editingSlot] = null;
    save();
    closeSheet('drink-sheet');
    render();
  });
  $('drink-form').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var amt = parseFloat($('drink-amount').value);
    if (!(amt >= 0.5 && amt <= 128)) { $('drink-error').hidden = false; $('drink-amount').focus(); return; }
    state.slots[editingSlot] = { title: $('drink-name').value.trim() || 'Water', amount: round1(amt) };
    save();
    closeSheet('drink-sheet');
    render();
  });

  $('reminder-dismiss').addEventListener('click', function () {
    state.dismissedAt = Date.now(); save(); render();
  });

  // goal
  function clampGoal(v) { return Math.max(16, Math.min(200, v)); }
  function syncGlasses() {
    var v = parseInt($('goal-input').value, 10);
    $('goal-glasses').textContent = v > 0 ? Math.round(v / 8) : 0;
    $('goal-error').hidden = true;
  }
  $('goal-btn').addEventListener('click', function () {
    $('goal-input').value = state.goal; syncGlasses();
    openSheet('goal-sheet', 'goal-input');
  });
  $('goal-input').addEventListener('input', syncGlasses);
  $('goal-down').addEventListener('click', function () {
    $('goal-input').value = clampGoal((parseInt($('goal-input').value, 10) || state.goal) - 4); syncGlasses();
  });
  $('goal-up').addEventListener('click', function () {
    $('goal-input').value = clampGoal((parseInt($('goal-input').value, 10) || state.goal) + 4); syncGlasses();
  });
  $('goal-form').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var v = parseInt($('goal-input').value, 10);
    if (!(v >= 16 && v <= 200)) { $('goal-error').hidden = false; return; }
    state.goal = v; save();
    closeSheet('goal-sheet');
    render();
  });

  // keep other tabs in sync, refresh the reminder every 30 s
  window.addEventListener('storage', function (ev) {
    if (ev.key === STORE_KEY) { state = load(); render(); }
    if (ev.key === THEME_KEY && ev.newValue) applyTheme(ev.newValue);
  });
  setInterval(render, 30000);

  applyTheme(currentTheme());
  route();
})();
