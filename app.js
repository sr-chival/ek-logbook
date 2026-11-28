'use strict';
/* ---------- storage ---------- */
const KEY = 'logbook.v1';
const blank = () => ({ me: null, flights: {}, pilots: {}, prior: [], settings: { theme: 'night' } });
let DB;
try { DB = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { DB = blank(); }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch (e) { toast('Save failed: ' + e.message); } };
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();

/* ---------- utils ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const hm = m => { m = Math.round(m || 0); const s = m < 0 ? '-' : ''; m = Math.abs(m); return s + Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); };
const toMin = s => { if (s == null || s === '') return 0; s = String(s).trim(); if (/^\d+(\.\d+)?$/.test(s)) return Math.round(parseFloat(s) * 60); const m = s.match(/^(\d+)\s*:\s*(\d{1,2})$/); return m ? +m[1] * 60 + +m[2] : 0; };
const parseDate = s => { const m = String(s).trim().match(/^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/); if (!m) return null; return `${m[3]}-${String(MON.indexOf(m[2].toUpperCase()) + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`; };
const fmtDate = iso => { const [y, m, d] = iso.split('-'); return `${+d} ${MON[+m - 1][0]}${MON[+m - 1].slice(1).toLowerCase()} ${y}`; };
const today = () => new Date().toISOString().slice(0, 10);
const daysAgo = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
const addDays = (iso, n) => new Date(Date.parse(iso + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const splitName = s => s.replace(/([a-z])([A-Z])/g, '$1 $2').trim();
const sum = (a, f) => a.reduce((t, x) => t + (f(x) || 0), 0);
const countBy = (a, f) => { const o = {}; a.forEach(x => [].concat(f(x)).forEach(k => { if (k) o[k] = (o[k] || 0) + 1; })); return Object.entries(o).sort((a, b) => b[1] - a[1]); };
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 2600); }
const flights = () => Object.values(DB.flights).sort((a, b) => (b.date + (b.atd || '')).localeCompare(a.date + (a.atd || '')));
const others = f => (f.crew || []).filter(c => c.id !== DB.me);
const capt = f => others(f).find(c => c.rank === 'CA');

/* ---------- import ---------- */
function parseCrew(s) {
  const out = []; const re = /([^,(]+)\((\d+)-([A-Z]+)\)/g; let m;
  while ((m = re.exec(s || ''))) out.push({ name: splitName(m[1].trim()), id: m[2], rank: m[3] });
  return out;
}
function importRows(rows) {
  let hi = rows.findIndex(r => String(r[0] || '').trim() === 'Flight Date');
  if (hi < 0) throw new Error('Could not find "Flight Date" header. Is this the CrewLog Flight Time Report?');
  const hdr = rows[hi].map(h => String(h || '').trim());
  const ix = n => hdr.indexOf(n);
  const meRow = rows.slice(0, hi).find(r => /#\d+/.test(String(r[0] || '')));
  if (meRow) {
    const mm = String(meRow[0]).match(/^(\w+)\s*-\s*(.+?)\s*#(\d+)/);
    if (mm) { DB.me = mm[3]; DB.meName = mm[2]; DB.meRank = mm[1]; }
  }
  let added = 0, updated = 0;
  for (const r of rows.slice(hi + 1)) {
    const date = parseDate(r[ix('Flight Date')]); if (!date) continue;
    const g = n => { const v = r[ix(n)]; return v == null ? '' : String(v).trim(); };
    const f = {
      date, type: g('A/C Type'), flt: g('Flt No'), reg: g('A/C Reg'), from: g('From'), to: g('To'),
      atd: g('ATD'), ata: g('ATA'), block: toMin(g('Block')), stick: toMin(g('Stick')),
      tko: g('Take off').toUpperCase() === 'Y', ldg: g('Landing').toUpperCase() === 'Y',
      sdc: g('SDC') ? g('SDC').split(',').map(s => s.trim()).filter(Boolean) : [],
      crew: parseCrew(g('Crew Name')), src: 'ek'
    };
    f.id = `${f.date}_${f.flt}_${f.from}_${f.to}_${f.atd}`;
    const old = DB.flights[f.id];
    if (old) { DB.flights[f.id] = Object.assign(old, f); updated++; } else { DB.flights[f.id] = Object.assign({ note: '', tags: [], star: false }, f); added++; }
    for (const c of f.crew) if (c.id !== DB.me) {
      const p = DB.pilots[c.id] || (DB.pilots[c.id] = { id: c.id, name: c.name, note: '', rating: 0 });
      p.name = c.name; p.rank = c.rank;
    }
  }
  save();
  return { added, updated };
}
$('#fileXlsx').addEventListener('change', async e => {
  const file = e.target.files[0]; e.target.value = ''; if (!file) return;
  try {
    const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: null });
    const r = importRows(rows);
    toast(`Imported: ${r.added} new, ${r.updated} updated`); route();
  } catch (err) { toast(err.message); }
});
$('#fileJson').addEventListener('change', async e => {
  const file = e.target.files[0]; e.target.value = ''; if (!file) return;
  try {
    const d = JSON.parse(await file.text());
    if (!d.flights) throw new Error('Not a logbook backup');
    if (!confirm('Replace everything on this device with this backup?')) return;
    DB = Object.assign(blank(), d); save(); applyTheme(); toast('Backup restored'); route();
  } catch (err) { toast(err.message); }
});
function download(name, text, type) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

/* ---------- stats ---------- */
function stats() {
  const fs = flights(); const prior = sum(DB.prior, p => p.minutes);
  const inRange = (from, to = '9999') => fs.filter(f => f.date >= from && f.date <= to);
  const ldgs = fs.filter(f => f.ldg).map(f => f.date).sort().reverse();
  const recent = ldgs.filter(d => d >= daysAgo(90));
  const lapse = ldgs.length >= 3 ? addDays(ldgs[2], 90) : null;
  return {
    fs, prior, block: sum(fs, f => f.block), stick: sum(fs, f => f.stick),
    tko: fs.filter(f => f.tko).length, ldg: ldgs.length,
    d7: sum(inRange(daysAgo(6)), f => f.block), d28: sum(inRange(daysAgo(27)), f => f.block),
    d365: sum(inRange(daysAgo(364)), f => f.block), ytd: sum(inRange(today().slice(0, 4) + '-01-01'), f => f.block),
    ldg90: recent.length, lastLdg: ldgs[0], lapse
  };
}

/* ---------- views ---------- */
const views = {};
let backTo = null;
function setTop(title, { back = null, actions = '' } = {}) {
  $('#title').textContent = title; backTo = back; $('#back').hidden = !back; $('#topact').innerHTML = actions;
}
$('#back').onclick = () => { if (history.length > 1) history.back(); else location.hash = backTo || '#/'; };

views.home = () => {
  setTop('Logbook');
  const s = stats();
  if (!s.fs.length && !DB.prior.length) return `
    <div class="card empty"><p><b>No flights yet.</b></p>
    <p>Download the Flight Time Report (xlsx) from the EK portal and import it.</p>
    <p><button class="btn pri" onclick="pickXlsx()">Import EK report</button></p></div>`;
  const left = s.lapse ? Math.round((Date.parse(s.lapse) - Date.parse(today())) / 864e5) : null;
  const rc = s.ldg90 >= 3 ? (left <= 14 ? 'warn' : 'good') : 'bad';
  const years = countBy(s.fs, f => f.date.slice(0, 4)).map(([y]) => y).sort();
  const yb = years.map(y => [y, sum(s.fs.filter(f => f.date.startsWith(y)), f => f.block)]);
  const maxY = Math.max(...yb.map(x => x[1]), 1);
  const top = (arr, n = 6) => arr.slice(0, n).map(([k, v]) => `<div class="row"><span>${esc(k)}</span><span class="muted">${v}</span></div>`).join('');
  const caps = countBy(s.fs, f => others(f).map(c => c.id)).slice(0, 6).map(([id, n]) => `<a class="row" href="#/pilot/${id}"><span>${esc(DB.pilots[id]?.name || id)}</span><span class="muted">${n}</span></a>`).join('');
  return `
  <div class="card hero">
    <div><div class="lbl">Total time</div><div class="big">${hm(s.block + s.prior)}</div>
      <div class="lbl">${s.prior ? `${hm(s.prior)} prior + ${hm(s.block)} EK` : 'block'}</div></div>
    <div><div class="lbl">EK stick</div><div class="big">${hm(s.stick)}</div>
      <div class="lbl">${s.fs.length} sectors · ${s.ldg} landings</div></div>
  </div>
  <div class="card"><h2>Recent</h2><div class="grid">
    <div class="stat"><span class="lbl">7 days</span><b>${hm(s.d7)}</b></div>
    <div class="stat"><span class="lbl">28 days</span><b>${hm(s.d28)}</b></div>
    <div class="stat"><span class="lbl">365 days</span><b>${hm(s.d365)}</b></div>
    <div class="stat"><span class="lbl">This year</span><b>${hm(s.ytd)}</b></div>
  </div></div>
  <div class="card"><h2>Landing recency</h2><div class="grid">
    <div class="stat ${rc}"><span class="lbl">Landings, 90 d</span><b>${s.ldg90} / 3</b></div>
    <div class="stat"><span class="lbl">Last landing</span><b>${s.lastLdg ? fmtDate(s.lastLdg) : 'none'}</b></div>
    <div class="stat ${rc}"><span class="lbl">Lapses</span><b>${s.lapse ? fmtDate(s.lapse) : 'n/a'}</b><span class="lbl">${left != null ? (left < 0 ? 'lapsed' : left + ' days') : ''}</span></div>
  </div></div>
  <div class="card bars"><h2>Block by year</h2>${yb.map(([y, m]) => `<div class="row"><span>${y}</span><div class="bar" style="width:${m / maxY * 100}%"></div><span>${hm(m)}</span></div>`).join('')}</div>
  <div class="cols">
    <div class="card rank"><h2>Top destinations</h2>${top(countBy(s.fs, f => f.to !== 'DXB' ? f.to : null))}</div>
    <div class="card rank"><h2>Most flown with</h2>${caps}</div>
    <div class="card rank"><h2>Tails</h2>${top(countBy(s.fs, f => f.reg))}</div>
    <div class="card rank"><h2>Special duties</h2>${top(countBy(s.fs, f => f.sdc).map(([k, v]) => [SDC[k] ? `${k} · ${SDC[k]}` : k, v]))}</div>
  </div>`;
};

let fState = { q: '', year: 'all', filter: 'all' };
views.flights = () => {
  setTop('Flights', { actions: `<button class="btn sm pri" onclick="location.hash='#/edit/new'">+ Add</button>` });
  const all = flights();
  const years = [...new Set(all.map(f => f.date.slice(0, 4)))].sort().reverse();
  return `
  <input type="search" class="search" id="fq" placeholder="Search route, reg, flight, crew, notes" value="${esc(fState.q)}">
  <div class="chips">${['all', ...years].map(y => `<button data-y="${y}" class="${fState.year === y ? 'on' : ''}">${y === 'all' ? 'All years' : y}</button>`).join('')}</div>
  <div class="chips">${[['all', 'All'], ['ldg', 'My landings'], ['note', 'With notes'], ['star', 'Starred'], ['sdc', 'Special duty']].map(([k, l]) => `<button data-f="${k}" class="${fState.filter === k ? 'on' : ''}">${l}</button>`).join('')}</div>
  <div id="flist"></div>`;
};
views.flights.after = () => {
  const draw = () => {
    const q = fState.q.toLowerCase().trim();
    let fs = flights().filter(f => fState.year === 'all' || f.date.startsWith(fState.year));
    if (fState.filter === 'ldg') fs = fs.filter(f => f.ldg);
    if (fState.filter === 'note') fs = fs.filter(f => f.note);
    if (fState.filter === 'star') fs = fs.filter(f => f.star);
    if (fState.filter === 'sdc') fs = fs.filter(f => f.sdc?.length);
    if (q) fs = fs.filter(f => [f.from, f.to, f.from + '-' + f.to, f.reg, f.flt, 'ek' + f.flt, f.note, (f.tags || []).join(' '), f.sdc.join(' '), ...(f.crew || []).map(c => c.name)].join(' ').toLowerCase().includes(q));
    if (!fs.length) { $('#flist').innerHTML = `<div class="empty">No flights</div>`; return; }
    let html = '', cur = null, group = [];
    const flush = () => {
      if (!group.length) return;
      const [y, m] = cur.split('-');
      html += `<div class="month"><span>${MON[+m - 1]} ${y}</span><span>${hm(sum(group, f => f.block))} · ${group.length}</span></div><div class="list">${group.map(row).join('')}</div>`;
    };
    for (const f of fs) { const k = f.date.slice(0, 7); if (k !== cur) { flush(); cur = k; group = []; } group.push(f); }
    flush();
    $('#flist').innerHTML = html;
  };
  const row = f => {
    const c = capt(f);
    return `<a class="li" href="#/flight/${encodeURIComponent(f.id)}">
      <div class="date"><b>${+f.date.slice(8)}</b><span>${MON[+f.date.slice(5, 7) - 1]}</span></div>
      <div class="main"><div class="t">${esc(f.from)} → ${esc(f.to)} ${f.star ? '★' : ''}${f.note ? '<span class="dot"></span>' : ''}</div>
      <div class="s">EK${esc(f.flt)} · ${esc(f.reg)}${c ? ' · ' + esc(c.name) : ''}${f.sdc?.length ? ' · ' + esc(f.sdc.join(',')) : ''}</div></div>
      <div class="r"><div class="t">${hm(f.block)}</div><div class="s">${f.ldg ? 'LDG' : f.tko ? 'T/O' : ''}</div></div></a>`;
  };
  $('#fq').oninput = e => { fState.q = e.target.value; draw(); };
  document.querySelectorAll('[data-y]').forEach(b => b.onclick = () => { fState.year = b.dataset.y; route(); });
  document.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { fState.filter = b.dataset.f; route(); });
  draw();
};

views.flight = id => {
  const f = DB.flights[id]; if (!f) return `<div class="empty">Flight not found</div>`;
  setTop(`EK${f.flt} · ${fmtDate(f.date)}`, { back: '#/flights', actions: `<button class="iconbtn" id="star" style="font-size:24px">${f.star ? '★' : '☆'}</button>` });
  const crew = others(f);
  return `
  <div class="card">
    <div class="route"><div class="ap">${esc(f.from)}</div><div class="mid">${esc(f.atd)}z → ${esc(f.ata)}z<br>${hm(f.block)} block</div><div class="ap">${esc(f.to)}</div></div>
  </div>
  <div class="card"><dl class="kv">
    <dt>Date</dt><dd>${fmtDate(f.date)}</dd>
    <dt>Aircraft</dt><dd>A${esc(f.type === '388' ? '380-800' : f.type)} · ${esc(f.reg)}</dd>
    <dt>Block</dt><dd>${hm(f.block)}</dd><dt>Stick</dt><dd>${hm(f.stick)}</dd>
    <dt>Take off / Landing</dt><dd>${f.tko ? 'Yes' : 'No'} / ${f.ldg ? 'Yes' : 'No'}</dd>
    ${f.src !== 'ek' ? `<dt>Source</dt><dd>Manual entry</dd>` : ''}
  </dl>
  ${f.sdc?.length ? `<div style="margin-top:10px">${f.sdc.map(c => `<span class="chip" title="${esc(SDC[c] || '')}"><b>${esc(c)}</b> ${esc(SDC[c] || '')}</span>`).join('')}</div>` : ''}
  </div>
  ${crew.length ? `<div class="list">${crew.map(c => `<a class="li" href="#/pilot/${c.id}"><div class="main"><div class="t">${esc(c.name)}</div><div class="s">${esc(c.rank)} · ${esc(c.id)}${DB.pilots[c.id]?.note ? ' · ' + esc(DB.pilots[c.id].note.split('\n')[0]) : ''}</div></div><div class="r muted">${'★'.repeat(DB.pilots[c.id]?.rating || 0)} ›</div></a>`).join('')}</div>` : ''}
  <div class="card"><h2>Notes</h2>
    <textarea id="note" placeholder="Weather, approach, what went well, what to remember...">${esc(f.note)}</textarea>
    <label class="f" style="margin-top:10px"><span>Tags (comma separated)</span><input id="tags" value="${esc((f.tags || []).join(', '))}" placeholder="go-around, CAT3, crosswind"></label>
    <div class="btns"><a class="btn sm" href="#/edit/${encodeURIComponent(f.id)}">Edit flight</a></div>
  </div>`;
};
views.flight.after = id => {
  const f = DB.flights[id]; if (!f) return;
  $('#note').oninput = e => { f.note = e.target.value; save(); };
  $('#tags').oninput = e => { f.tags = e.target.value.split(',').map(s => s.trim()).filter(Boolean); save(); };
  $('#star').onclick = () => { f.star = !f.star; save(); $('#star').textContent = f.star ? '★' : '☆'; };
};

views.edit = id => {
  const isNew = id === 'new'; const f = isNew ? { date: today(), type: '388', flt: '', reg: 'A6E', from: 'DXB', to: '', atd: '', ata: '', block: 0, stick: 0, tko: false, ldg: false, sdc: [], crew: [], note: '', tags: [] } : DB.flights[id];
  if (!f) return `<div class="empty">Not found</div>`;
  setTop(isNew ? 'Add flight' : 'Edit flight', { back: isNew ? '#/flights' : '#/flight/' + encodeURIComponent(id) });
  return `<div class="card">
    ${f.src === 'ek' ? `<p class="muted" style="margin-top:0">Imported from EK. Your edits get overwritten if you re-import a report that includes this flight. Notes are always kept.</p>` : ''}
    <div class="frow"><label class="f"><span>Date</span><input type="date" id="e_date" value="${f.date}"></label>
    <label class="f"><span>Flight no.</span><input id="e_flt" value="${esc(f.flt)}" inputmode="numeric"></label></div>
    <div class="frow"><label class="f"><span>From</span><input id="e_from" value="${esc(f.from)}" style="text-transform:uppercase"></label>
    <label class="f"><span>To</span><input id="e_to" value="${esc(f.to)}" style="text-transform:uppercase"></label></div>
    <div class="frow"><label class="f"><span>Type</span><input id="e_type" value="${esc(f.type)}"></label>
    <label class="f"><span>Reg</span><input id="e_reg" value="${esc(f.reg)}" style="text-transform:uppercase"></label></div>
    <div class="frow"><label class="f"><span>ATD (UTC)</span><input type="time" id="e_atd" value="${esc(f.atd)}"></label>
    <label class="f"><span>ATA (UTC)</span><input type="time" id="e_ata" value="${esc(f.ata)}"></label></div>
    <div class="frow"><label class="f"><span>Block (h:mm)</span><input id="e_block" value="${hm(f.block)}"></label>
    <label class="f"><span>Stick (h:mm)</span><input id="e_stick" value="${hm(f.stick)}"></label></div>
    <div class="frow"><label class="f"><span><input type="checkbox" id="e_tko" ${f.tko ? 'checked' : ''}> Take off</span></label>
    <label class="f"><span><input type="checkbox" id="e_ldg" ${f.ldg ? 'checked' : ''}> Landing</span></label></div>
    <label class="f"><span>Special duty codes (comma separated)</span><input id="e_sdc" value="${esc(f.sdc.join(','))}"></label>
    <label class="f"><span>Crew (one per line: Name, staff no, CA/FO)</span><textarea id="e_crew" style="min-height:70px">${esc(others(f).map(c => `${c.name}, ${c.id}, ${c.rank}`).join('\n'))}</textarea></label>
    <div class="btns"><button class="btn pri" id="e_save">Save</button>${isNew ? '' : `<button class="btn danger" id="e_del">Delete</button>`}</div>
  </div>`;
};
views.edit.after = id => {
  const isNew = id === 'new';
  const calc = () => {
    const a = $('#e_atd').value, b = $('#e_ata').value; if (!a || !b) return;
    let d = toMin(b) - toMin(a); if (d < 0) d += 1440; $('#e_block').value = hm(d); $('#e_stick').value = hm(d);
  };
  $('#e_atd').onchange = calc; $('#e_ata').onchange = calc;
  $('#e_save').onclick = () => {
    const v = k => $('#e_' + k).value.trim();
    const base = isNew ? { note: '', tags: [], star: false, src: 'manual' } : DB.flights[id];
    const crew = v('crew').split('\n').map(l => l.split(',').map(s => s.trim())).filter(p => p[0]).map(([name, cid, rank]) => ({ name, id: cid || 'x' + name.toLowerCase().replace(/\W/g, ''), rank: (rank || 'CA').toUpperCase() }));
    if (DB.me) { const me = (base.crew || []).find(c => c.id === DB.me); crew.push(me || { name: DB.meName || 'Me', id: DB.me, rank: DB.meRank || 'FO' }); }
    const f = Object.assign(base, {
      date: v('date'), flt: v('flt'), from: v('from').toUpperCase(), to: v('to').toUpperCase(), type: v('type'), reg: v('reg').toUpperCase(),
      atd: v('atd'), ata: v('ata'), block: toMin(v('block')), stick: toMin(v('stick')), tko: $('#e_tko').checked, ldg: $('#e_ldg').checked,
      sdc: v('sdc').split(',').map(s => s.trim().toUpperCase()).filter(Boolean), crew
    });
    if (!f.date || !f.from || !f.to) return toast('Date, from and to are required');
    for (const c of crew) if (c.id !== DB.me) { const p = DB.pilots[c.id] || (DB.pilots[c.id] = { id: c.id, name: c.name, note: '', rating: 0 }); p.rank = c.rank; }
    const nid = isNew ? `${f.date}_${f.flt || 'M' + Date.now()}_${f.from}` : id;
    f.id = nid; DB.flights[nid] = f; save(); toast('Saved');
    location.replace('#/flight/' + encodeURIComponent(nid));
  };
  if (!isNew) $('#e_del').onclick = () => { if (confirm('Delete this flight? Notes on it are lost.')) { delete DB.flights[id]; save(); location.replace('#/flights'); } };
};

let pState = { q: '', sort: 'count' };
views.pilots = () => {
  setTop('Pilots');
  return `<input type="search" class="search" id="pq" placeholder="Search name, staff no, notes" value="${esc(pState.q)}">
  <div class="chips">${[['count', 'Most flown'], ['recent', 'Recent'], ['name', 'A to Z'], ['rated', 'Rated'], ['notes', 'With notes']].map(([k, l]) => `<button data-s="${k}" class="${pState.sort === k ? 'on' : ''}">${l}</button>`).join('')}</div>
  <div id="plist"></div>`;
};
views.pilots.after = () => {
  const agg = {};
  for (const f of flights()) for (const c of others(f)) { const a = agg[c.id] || (agg[c.id] = { n: 0, last: '' }); a.n++; if (f.date > a.last) a.last = f.date; }
  const draw = () => {
    const q = pState.q.toLowerCase().trim();
    let ps = Object.values(DB.pilots).map(p => Object.assign({}, p, agg[p.id] || { n: 0, last: '' }));
    if (q) ps = ps.filter(p => [p.name, p.id, p.note].join(' ').toLowerCase().includes(q));
    if (pState.sort === 'notes') ps = ps.filter(p => p.note);
    if (pState.sort === 'rated') ps = ps.filter(p => p.rating).sort((a, b) => b.rating - a.rating || b.n - a.n);
    else if (pState.sort === 'name') ps.sort((a, b) => a.name.localeCompare(b.name));
    else if (pState.sort === 'recent') ps.sort((a, b) => b.last.localeCompare(a.last));
    else ps.sort((a, b) => b.n - a.n || b.last.localeCompare(a.last));
    $('#plist').innerHTML = ps.length ? `<div class="list">${ps.map(p => `<a class="li" href="#/pilot/${p.id}">
      <div class="main"><div class="t">${esc(p.name)} ${p.note ? '<span class="dot"></span>' : ''}</div>
      <div class="s">${esc(p.rank || '')} · ${esc(p.id)}${p.last ? ' · last ' + fmtDate(p.last) : ''}${p.note ? ' · ' + esc(p.note.split('\n')[0]) : ''}</div></div>
      <div class="r"><div class="t">${p.n}</div><div class="s">${'★'.repeat(p.rating || 0)}</div></div></a>`).join('')}</div>` : `<div class="empty">No pilots</div>`;
  };
  $('#pq').oninput = e => { pState.q = e.target.value; draw(); };
  document.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { pState.sort = b.dataset.s; route(); });
  draw();
};

views.pilot = id => {
  const p = DB.pilots[id]; if (!p) return `<div class="empty">Pilot not found</div>`;
  setTop(p.name, { back: '#/pilots' });
  const fs = flights().filter(f => (f.crew || []).some(c => c.id === id));
  return `<div class="card"><dl class="kv"><dt>Staff no.</dt><dd>${esc(p.id)}</dd><dt>Rank</dt><dd>${esc(p.rank || '')}</dd>
    <dt>Flights together</dt><dd>${fs.length}</dd><dt>Block together</dt><dd>${hm(sum(fs, f => f.block))}</dd>
    ${fs.length ? `<dt>First / last</dt><dd>${fmtDate(fs[fs.length - 1].date)} / ${fmtDate(fs[0].date)}</dd>` : ''}</dl>
    <div class="stars" style="margin-top:10px">${[1, 2, 3, 4, 5].map(i => `<button data-r="${i}" class="${(p.rating || 0) >= i ? 'on' : ''}">★</button>`).join('')}</div></div>
  <div class="card"><h2>Notes</h2><textarea id="pnote" placeholder="What they're like, how they run the flight deck, things they like briefed...">${esc(p.note)}</textarea></div>
  <div class="list">${fs.map(f => `<a class="li" href="#/flight/${encodeURIComponent(f.id)}"><div class="main"><div class="t">${esc(f.from)} → ${esc(f.to)}${f.note ? '<span class="dot"></span>' : ''}</div><div class="s">${fmtDate(f.date)} · EK${esc(f.flt)} · ${esc(f.reg)}</div></div><div class="r">${hm(f.block)}</div></a>`).join('')}</div>`;
};
views.pilot.after = id => {
  const p = DB.pilots[id]; if (!p) return;
  $('#pnote').oninput = e => { p.note = e.target.value; save(); };
  document.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { const r = +b.dataset.r; p.rating = p.rating === r ? 0 : r; save(); route(); });
};

const THEMES = [['night', 'Night', '#0b1220', '#d9b45a'], ['cockpit', 'Cockpit', '#000', '#2fe07a'], ['ek', 'Red', '#fff', '#c8102e'], ['desert', 'Desert', '#f4ece0', '#b5642c'], ['paper', 'Paper', '#f6f3ea', '#1f5a3d']];
views.more = () => {
  setTop('More');
  const s = stats();
  return `
  <div class="card"><h2>Import</h2>
    <p class="muted" style="margin-top:0">EK portal → CrewLog → Flight Time Report → export xlsx. Re-import anytime, duplicates are merged and your notes are kept.</p>
    <button class="btn pri" onclick="pickXlsx()">Import EK report</button></div>
  <div class="card"><h2>Prior experience</h2>
    <p class="muted" style="margin-top:0">Training and earlier flying, added as totals.</p>
    ${DB.prior.length ? `<div class="list">${DB.prior.map((p, i) => `<a class="li" href="#/prior/${i}"><div class="main"><div class="t">${esc(p.label)}</div><div class="s">${p.from ? fmtDate(p.from) : ''}${p.to ? ' to ' + fmtDate(p.to) : ''}${p.note ? ' · ' + esc(p.note.split('\n')[0]) : ''}</div></div><div class="r">${hm(p.minutes)}</div></a>`).join('')}</div>` : ''}
    <a class="btn" href="#/prior/new">+ Add period</a></div>
  <div class="card"><h2>Theme</h2><div class="themes">${THEMES.map(([k, l, bg, ac]) => `<div class="theme ${DB.settings.theme === k ? 'on' : ''}" data-t="${k}" style="background:${bg};color:${ac}"><i style="background:${ac}"></i>${l}</div>`).join('')}</div></div>
  <div class="card"><h2>Backup</h2>
    <p class="muted" style="margin-top:0">Data lives on this device only. Back up now and then, and use this to move notes between iPad and phone.</p>
    <div class="btns"><button class="btn" id="bk">Save backup</button><button class="btn" onclick="$('#fileJson').click()">Restore backup</button><button class="btn" id="csv">Export CSV</button></div></div>
  <div class="card"><h2>Summary</h2><dl class="kv">
    <dt>Pilot</dt><dd>${esc((DB.meName || '').toLowerCase().replace(/\b\w/g, c => c.toUpperCase()))} ${esc(DB.me || '')}</dd>
    <dt>Flights</dt><dd>${s.fs.length}</dd><dt>Pilots</dt><dd>${Object.keys(DB.pilots).length}</dd>
    <dt>Notes</dt><dd>${s.fs.filter(f => f.note).length} flights, ${Object.values(DB.pilots).filter(p => p.note).length} pilots</dd></dl>
    <div class="btns" style="margin-top:12px"><button class="btn danger sm" id="wipe">Erase all data</button></div></div>`;
};
views.more.after = () => {
  document.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { DB.settings.theme = b.dataset.t; save(); applyTheme(); route(); });
  $('#bk').onclick = () => download(`logbook-backup-${today()}.json`, JSON.stringify(DB), 'application/json');
  $('#csv').onclick = () => {
    const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [['Date', 'Type', 'Flight', 'Reg', 'From', 'To', 'ATD', 'ATA', 'Block', 'Stick', 'Takeoff', 'Landing', 'SDC', 'Captain', 'Crew', 'Tags', 'Notes'].join(',')];
    for (const f of flights().reverse()) lines.push([f.date, f.type, f.flt, f.reg, f.from, f.to, f.atd, f.ata, hm(f.block), hm(f.stick), f.tko ? 'Y' : '', f.ldg ? 'Y' : '', f.sdc.join(' '), capt(f)?.name, others(f).map(c => c.name).join('; '), (f.tags || []).join('; '), f.note].map(q).join(','));
    download(`logbook-${today()}.csv`, lines.join('\n'), 'text/csv');
  };
  $('#wipe').onclick = () => { if (confirm('Erase ALL flights, notes and pilots on this device?') && confirm('Really? Save a backup first if unsure.')) { DB = blank(); save(); route(); } };
};

views.prior = id => {
  const isNew = id === 'new'; const p = isNew ? { label: '', from: '', to: '', minutes: 0, note: '' } : DB.prior[+id];
  if (!p) return `<div class="empty">Not found</div>`;
  setTop(isNew ? 'Add prior experience' : p.label, { back: '#/more' });
  return `<div class="card">
    <label class="f"><span>Name</span><input id="p_label" value="${esc(p.label)}" placeholder="e.g. Flight school, A320 at previous airline"></label>
    <div class="frow"><label class="f"><span>Start</span><input type="date" id="p_from" value="${esc(p.from)}"></label>
    <label class="f"><span>End</span><input type="date" id="p_to" value="${esc(p.to)}"></label></div>
    <label class="f"><span>Total hours (h:mm or decimal)</span><input id="p_min" value="${p.minutes ? hm(p.minutes) : ''}" placeholder="1520:30"></label>
    <label class="f"><span>Notes</span><textarea id="p_note" placeholder="Aircraft types, base, anything worth remembering">${esc(p.note)}</textarea></label>
    <div class="btns"><button class="btn pri" id="p_save">Save</button>${isNew ? '' : `<button class="btn danger" id="p_del">Delete</button>`}</div></div>`;
};
views.prior.after = id => {
  const isNew = id === 'new';
  $('#p_save').onclick = () => {
    const p = { label: $('#p_label').value.trim() || 'Prior experience', from: $('#p_from').value, to: $('#p_to').value, minutes: toMin($('#p_min').value), note: $('#p_note').value };
    if (isNew) DB.prior.push(p); else DB.prior[+id] = p;
    DB.prior.sort((a, b) => (a.from || '').localeCompare(b.from || '')); save(); location.replace('#/more');
  };
  if (!isNew) $('#p_del').onclick = () => { if (confirm('Delete this period?')) { DB.prior.splice(+id, 1); save(); location.replace('#/more'); } };
};

/* ---------- router ---------- */
function pickXlsx() { $('#fileXlsx').click(); }
function applyTheme() {
  document.documentElement.dataset.theme = DB.settings.theme || 'night';
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  document.querySelector('meta[name=theme-color]').setAttribute('content', bg);
}
function route() {
  const [, name = '', arg] = (location.hash || '#/').match(/^#\/([^/]*)\/?(.*)$/) || [];
  const v = views[name || 'home'] || views.home; const a = decodeURIComponent(arg || '');
  $('#view').innerHTML = v(a);
  if (v.after) v.after(a);
  const tab = { '': 'home', home: 'home', flights: 'flights', flight: 'flights', edit: 'flights', pilots: 'pilots', pilot: 'pilots', more: 'more', prior: 'more' }[name] || 'home';
  document.querySelectorAll('#tabs a').forEach(t => t.classList.toggle('on', t.dataset.tab === tab));
}
let lastHash = location.hash;
window.addEventListener('hashchange', () => {
  const deeper = /#\/(flight|pilot|edit|prior)\//.test(location.hash);
  const fromDeeper = /#\/(flight|pilot|edit|prior)\//.test(lastHash);
  lastHash = location.hash; route();
  if (deeper || fromDeeper || true) window.scrollTo(0, 0);
});
applyTheme(); route();
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js');
