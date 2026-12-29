(function () {
  'use strict';
  var MAP = 'openstreetmap'; // change to 'usgs' to use the U.S. government map instead
  var PAGE = 10; // results shown at a time
  var MILES = [1, 5, 10, 25, 50], reach = 50; // distance buttons, and the one picked at the start
  var $ = function (id) { return document.getElementById(id); };
  var sites = [], zips = {}, cities = {}, states = {}, stateNames = {};
  var start = null, filter = 'All', shown = PAGE, far = false, map, layer, home, pins = [];
  var LABELS = { All: 'All places', Library: 'Libraries', 'Job center': 'Job centers', 'Community organization': 'Community organizations' };
  var PLURAL = { All: ['place', 'places'], Library: ['library', 'libraries'], 'Job center': ['job center', 'job centers'], 'Community organization': ['community organization', 'community organizations'] };

  function load(name) {
    var box = document.getElementById('data-' + name); // only in the one-file preview
    var text = box ? Promise.resolve(box.textContent.trim()) : fetch('data/' + name + '.csv').then(function (r) {
      if (!r.ok) throw new Error(name); return r.text();
    });
    return text.then(function (t) { return Papa.parse(t, { header: true, skipEmptyLines: true }).data; });
  }
  function zip5(z) { z = String(z || '').trim().split('-')[0]; return z ? ('00000' + z).slice(-5) : ''; }
  function norm(s) {
    return s.toLowerCase().replace(/[.'’]/g, '').replace(/\s+/g, ' ').trim()
      .replace(/^st /, 'saint ').replace(/^ft /, 'fort ').replace(/^mt /, 'mount ');
  }
  function mid(a) { a = a.slice().sort(function (x, y) { return x - y; }); var h = a.length >> 1; return a.length % 2 ? a[h] : (a[h - 1] + a[h]) / 2; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  var ready = Promise.all([load('sites'), load('zips'), load('states')]).then(function (d) {
    d[1].forEach(function (z) {
      var p = { lat: +z.lat, lon: +z.lon, state: z.state, city: z.city };
      zips[zip5(z.zip)] = p; addCity(z.city, z.state, p);
    });
    d[2].forEach(function (s) { states[s.state] = s; stateNames[norm(s.name)] = s.state; });
    stateNames['washington dc'] = 'DC';
    d[0].forEach(function (s) {
      if (!s.name) return;
      s.zip = zip5(s.zip); s.ok = /^y/i.test(s.confirmed || '');
      if (s.lat && s.lon) { s.lat = +s.lat; s.lon = +s.lon; }
      else if (zips[s.zip]) { s.lat = zips[s.zip].lat; s.lon = zips[s.zip].lon; s.rough = true; }
      else return;
      if (!(cities[norm(s.city)] || {})[s.state]) addCity(s.city, s.state, s);
      sites.push(s);
    });
  });
  function addCity(c, st, p) {
    var k = norm(c); cities[k] = cities[k] || {}; cities[k][st] = cities[k][st] || { name: c, lat: [], lon: [] };
    cities[k][st].lat.push(p.lat); cities[k][st].lon.push(p.lon);
  }
  function miles(a, b) {
    var r = Math.PI / 180, x = Math.sin((b.lat - a.lat) * r / 2), y = Math.sin((b.lon - a.lon) * r / 2);
    return 7917.5 * Math.asin(Math.sqrt(x * x + Math.cos(a.lat * r) * Math.cos(b.lat * r) * y * y));
  }

  function say(text, options) {
    var m = $('message'); m.textContent = text || '';
    if (options) { m.appendChild(document.createElement('br')); options.forEach(function (o) { var b = el('button', '', o.label); b.type = 'button'; b.onclick = o.go; m.appendChild(b); }); }
  }
  function search(q) {
    q = q.trim(); say('');
    if (!q) { say('Type a ZIP code or a city.'); $('place').focus(); return; }
    var z = q.match(/^(\d{5})(-?\d{4})?$/);
    if (z) {
      if (zips[z[1]]) go({ lat: zips[z[1]].lat, lon: zips[z[1]].lon, state: zips[z[1]].state, label: z[1] }, q);
      else say('We don’t have ZIP code ' + z[1] + '. Check the number, or type your city and state.');
      return;
    }
    if (/^\d+$/.test(q)) { say('A ZIP code has 5 numbers.'); return; }
    var name = q, st = null, parts = q.split(',');
    if (parts.length > 1) { name = parts[0]; st = toState(parts[1]); }
    else {
      var w = q.split(/\s+/);
      for (var i = 1; i < w.length && !st; i++) { var s = toState(w.slice(i).join(' ')); if (s && cities[norm(w.slice(0, i).join(' '))]) { st = s; name = w.slice(0, i).join(' '); } }
    }
    var k = norm(name); if (k === 'nyc' || k === 'new york city') { k = 'new york'; st = 'NY'; }
    var c = cities[k];
    if (!c || (st && !c[st])) { say('We couldn’t find “' + q + '”. Check the spelling, or try a ZIP code.'); return; }
    var list = st ? [st] : Object.keys(c).sort(function (a, b) { return c[b].lat.length - c[a].lat.length || (a < b ? -1 : 1); });
    var pick = function (s) { go({ lat: mid(c[s].lat), lon: mid(c[s].lon), state: s, label: c[s].name + ', ' + s }, c[s].name + ', ' + s); };
    if (list.length === 1) pick(list[0]);
    else say('Which ' + c[list[0]].name + '?', list.map(function (s) { return { label: (states[s] || {}).name || s, go: function () { say(''); pick(s); } }; }));
  }
  function toState(s) { s = norm(s).replace(/\s*\d{5}$/, ''); var u = s.toUpperCase(); return states[u] ? u : stateNames[s] || null; }

  function go(p, typed) {
    start = p; shown = PAGE; far = false;
    if (typed) { $('place').value = typed; try { history.replaceState(null, '', '#' + encodeURIComponent(typed)); } catch (e) {} }
    draw(true);
    if (typed) $('heading').focus({ preventScroll: true });
  }
  function nearestState(p) { var b = null, d = 1e9; Object.keys(zips).forEach(function (z) { var m = Math.abs(zips[z].lat - p.lat) + Math.abs(zips[z].lon - p.lon); if (m < d) { d = m; b = zips[z]; } }); return b && b.state; }
  function exact(lat, lon) {
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    go({ lat: lat, lon: lon, state: nearestState({ lat: lat, lon: lon }), label: 'your starting point', exact: true });
  }

  function mapSetup() {
    map = L.map('map', { scrollWheelZoom: false });
    map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
    var osm = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, referrerPolicy: 'strict-origin-when-cross-origin', attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' });
    var usgs = L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}', { maxNativeZoom: 16, maxZoom: 19, attribution: 'Map: <a href="https://www.usgs.gov/programs/national-geospatial-program/national-map">USGS The National Map</a>' });
    // OpenStreetMap only works on a real website, so a copy opened from a computer uses the government map.
    var useOSM = MAP === 'openstreetmap' && /^http/.test(location.protocol), first = useOSM ? osm : usgs, backup = useOSM ? usgs : osm;
    var bad = 0, bad2 = 0, good = false, swapped = false, note = $('mapnote');
    [first, backup].forEach(function (m) { m.on('tileload', function () { good = true; note.hidden = true; }); });
    first.on('tileerror', function () { if (++bad > 3 && !good && !swapped) { swapped = true; map.removeLayer(first); backup.addTo(map); } });
    backup.on('tileerror', function () { // neither map can load, for example inside a chat preview or behind a strict filter
      if (++bad2 > 3 && !good) note.hidden = false;
    });
    first.addTo(map);
    layer = L.layerGroup().addTo(map);
    map.on('click', function (e) {
      var b = el('button', '', 'Start from here'); b.type = 'button';
      b.onclick = function () { map.closePopup(); exact(e.latlng.lat, e.latlng.lng); };
      L.popup().setLatLng(e.latlng).setContent(b).openOn(map);
    });
  }
  function icon(cls, text) { var s = cls.indexOf('home') > -1 ? 26 : 30; return L.divIcon({ className: '', html: '<span class="pin ' + cls + '">' + (text || '') + '</span>', iconSize: [s, s], iconAnchor: [s / 2, s / 2], popupAnchor: [0, -14] }); }

  function needs(s) {
    var n = []; if (!s.ok) n.push('We couldn’t confirm this place has computers. Call before you go.');
    if (s.before_you_go) n.push(s.before_you_go); return n;
  }
  function needBox(s) { var n = needs(s); if (!n.length) return null; var d = el('div', 'need', 'Before you go: '); n.forEach(function (t, i) { d.appendChild(el(i || n.length > 1 ? 'span' : 'b', '', t)); }); return d; }
  function dist(m) { return m < 0.1 ? 'less than 0.1 miles away' : m < 10 ? m.toFixed(1) + ' miles away' : Math.round(m) + ' miles away'; }

  function mi(n) { return n + (n === 1 ? ' mile' : ' miles'); }

  function draw(refit) {
    $('results').hidden = false;
    if (!map) mapSetup(); else map.invalidateSize();
    var showNo = $('unverified').checked;
    var all = sites.filter(function (s) { return (showNo || s.ok) && (filter === 'All' || s.type === filter); });
    all.forEach(function (s) { s.d = miles(start, s); });
    all.sort(function (a, b) { return a.d - b.d; });
    var near = far ? all : all.filter(function (s) { return s.d <= reach; });
    var view = near.slice(0, shown), w = PLURAL[filter], within = ' within ' + mi(reach) + ' of ' + start.label;
    $('heading').textContent = far ? 'Closest ' + w[1] + ' to ' + start.label
      : near.length ? near.length.toLocaleString() + ' ' + w[near.length === 1 ? 0 : 1] + within
      : 'No ' + w[1] + within;
    $('fromzip').hidden = far || start.exact || reach > 5;
    $('fromzip').textContent = 'Measured from the middle of ' + start.label + ', not your home. To measure from home, tap your street on the map.';
    var extra = showNo ? 0 : sites.filter(function (s) { return !s.ok && (filter === 'All' || s.type === filter) && miles(start, s) <= reach; }).length;
    $('extra').textContent = extra ? ' (' + extra.toLocaleString() + ' more nearby)' : '';
    $('keyno').hidden = !showNo;
    MILES.forEach(function (n, i) { $('reach').children[i].setAttribute('aria-pressed', !far && n === reach); });
    Object.keys(LABELS).forEach(function (k, i) { $('filters').children[i].setAttribute('aria-pressed', k === filter); });

    layer.clearLayers(); pins = [];
    var ul = $('list'); ul.textContent = '';
    view.forEach(function (s, i) {
      var m = L.marker([s.lat, s.lon], { icon: icon(s.ok ? '' : 'no', i + 1), title: (i + 1) + '. ' + s.name, alt: (i + 1) + '. ' + s.name, zIndexOffset: 500 - i * 10 }).addTo(layer);
      pins.push(m); ul.appendChild(card(s, i, m));
      m.bindPopup(function () {
        var d = el('div'); d.appendChild(el('strong', '', s.name)); d.appendChild(el('div', '', dist(s.d)));
        var n = needBox(s); if (n) d.appendChild(n);
        var b = el('button', '', 'See details'); b.type = 'button';
        b.onclick = function () { ul.children[i].scrollIntoView({ block: 'center' }); mark(i); }; d.appendChild(b); return d;
      }, { maxWidth: 250 });
      m.on('click', function () { mark(i); });
    });
    home = L.marker([start.lat, start.lon], { icon: icon('home'), draggable: true, title: 'Your starting point', alt: 'Your starting point', zIndexOffset: 1000 }).addTo(layer);
    home.on('dragend', function () { var p = home.getLatLng(); exact(p.lat, p.lng); });

    var more = $('more');
    if (near.length > view.length) { more.hidden = false; more.textContent = 'Show 10 more'; more.onclick = function () { shown += PAGE; draw(true); }; }
    else if (!near.length && all.length) { more.hidden = false; more.textContent = 'Show the closest ones (' + dist(all[0].d) + ')'; more.onclick = function () { far = true; draw(true); }; }
    else more.hidden = true;

    if (refit) {
      var pts = view.map(function (s) { return [s.lat, s.lon]; }); pts.push([start.lat, start.lon]);
      if (view.length) map.fitBounds(pts, { padding: [28, 28], maxZoom: 15, animate: false }); else map.setView([start.lat, start.lon], 10, { animate: false });
    }
    var st = states[start.state], e = $('ebt'); e.textContent = ''; e.hidden = !st;
    if (st) {
      e.appendChild(el('h2', '', 'EBT card help in ' + st.name)); var p = el('p');
      if (/^\d/.test(st.ebt_phone)) { p.appendChild(document.createTextNode('Call ')); var a = el('a', '', st.ebt_phone); a.href = 'tel:' + st.ebt_phone.replace(/\D/g, ''); p.appendChild(a); } else p.appendChild(document.createTextNode(st.ebt_phone));
      if (st.ebt_login) { p.appendChild(document.createTextNode(' or ')); var g = el('a', '', 'open the card login page'); g.href = st.ebt_login; g.target = '_blank'; g.rel = 'noopener'; p.appendChild(g); }
      p.appendChild(document.createTextNode('.')); e.appendChild(p);
    }
  }
  function mark(i) {
    Array.prototype.forEach.call($('list').children, function (c, j) { c.classList.toggle('on', j === i); });
    pins.forEach(function (m, j) { var p = m.getElement() && m.getElement().firstChild; if (p) p.classList.toggle('on', j === i); });
  }
  function card(s, i, m) {
    var li = el('li'), n = el('span', 'pin' + (s.ok ? '' : ' no'), i + 1), d = el('div', 'info'); n.setAttribute('aria-hidden', 'true');
    li.appendChild(n); li.appendChild(d);
    d.appendChild(el('h3', '', s.name)); d.appendChild(el('div', 'meta', s.type + ', ' + dist(s.d)));
    var addr = s.street + ', ' + s.city + ', ' + s.state + ' ' + s.zip; d.appendChild(el('div', '', addr));
    if (s.services) d.appendChild(el('div', '', s.services));
    if (s.ok) d.appendChild(el('div', 'ok', /sells|low-cost (laptop|refurb|used)/i.test(s.services) ? 'Low-cost computers for sale' : /used computers/i.test(s.services) ? 'Low-cost computers for sale' : 'Computers confirmed'));
    var b = needBox(s); if (b) d.appendChild(b);
    if (s.bring) d.appendChild(el('div', '', 'What to bring: ' + s.bring));
    if (s.cost) d.appendChild(el('div', '', 'Cost: ' + s.cost));
    if (s.rough) d.appendChild(el('div', 'meta', 'The map pin is approximate. Use the address.'));
    var a = el('div', 'acts'), g = el('a', 'main', 'Get directions in Google Maps');
    g.href = 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(s.name + ', ' + addr) + (start.exact ? '&origin=' + start.lat.toFixed(5) + ',' + start.lon.toFixed(5) : '');
    g.target = '_blank'; g.rel = 'noopener'; a.appendChild(g);
    if (s.phone) { var c = el('a', '', 'Call ' + s.phone); c.href = 'tel:' + s.phone.replace(/(?:x|ext).*$/i, '').replace(/\D/g, ''); a.appendChild(c); }
    var w = el('a', '', s.website ? 'Website' : 'Look up website');
    w.href = /^https?:/.test(s.website || '') ? s.website : 'https://www.google.com/search?q=' + encodeURIComponent(s.name + ' ' + s.city + ' ' + s.state); w.target = '_blank'; w.rel = 'noopener'; a.appendChild(w);
    var v = el('button', '', 'Show on map'); v.type = 'button';
    v.onclick = function () { mark(i); map.setView([s.lat, s.lon], Math.max(map.getZoom(), 14), { animate: false }); m.openPopup(); $('map').scrollIntoView({ block: 'nearest' }); }; a.appendChild(v);
    d.appendChild(a); return li;
  }

  Object.keys(LABELS).forEach(function (k) { var b = el('button', '', LABELS[k]); b.type = 'button'; b.onclick = function () { filter = k; shown = PAGE; far = false; draw(true); }; $('filters').appendChild(b); });
  MILES.forEach(function (n) { var b = el('button', '', mi(n)); b.type = 'button'; b.onclick = function () { reach = n; shown = PAGE; far = false; draw(true); }; $('reach').appendChild(b); });
  $('unverified').onchange = function () { shown = PAGE; far = false; draw(true); };
  function wait(fn) { say('Loading the list…'); ready.then(function () { say(''); fn(); }, function () { say('The list didn’t load. Check your connection and refresh the page.'); }); }
  $('form').onsubmit = function (e) { e.preventDefault(); wait(function () { search($('place').value); }); };
  $('locate').onclick = function () {
    if (!navigator.geolocation) { say('Your browser can’t share your location. Type a ZIP code instead.'); return; }
    say('Finding you…');
    navigator.geolocation.getCurrentPosition(function (p) { wait(function () { $('place').value = ''; exact(p.coords.latitude, p.coords.longitude); }); }, function () { say('We couldn’t get your location. Type a ZIP code instead.'); }, { timeout: 10000, maximumAge: 300000 });
  };
  var h = ''; try { h = decodeURIComponent(location.hash.slice(1)); } catch (e) {}
  if (h) { $('place').value = h; wait(function () { search(h); }); }
})();
