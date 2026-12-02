import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const CONFIG = window.BRASCO_CONFIG || {};
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const euro = c => new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' }).format(c / 100);
const time = d => new Date(d).toLocaleString('nl-NL', { weekday: 'short', hour: '2-digit', minute: '2-digit' });

const CATEGORIES = ["Meal Deals","Sharing Platters","Losse porties","Sides","Loaded Potatoes"];
const STATUS = {
  pending_payment: 'Wacht op betaling', paid: 'Nieuw (betaald)', preparing: 'In bereiding', ready: 'Klaar',
  completed: 'Opgehaald', cancelled: 'Geannuleerd', failed: 'Betaling mislukt',
};
const NEXT = { paid: ['preparing', 'Start bereiding'], preparing: ['ready', 'Klaar voor afhalen'], ready: ['completed', 'Opgehaald'] };

if (!CONFIG.supabaseUrl || !CONFIG.supabaseAnonKey) {
  document.querySelector('.admin').insertAdjacentHTML('beforeend', '<p class="card">Vul eerst <code>config.js</code> in met je Supabase-gegevens.</p>');
  throw new Error('Supabase niet ingesteld');
}

const db = createClient(CONFIG.supabaseUrl, CONFIG.supabaseAnonKey);
let channel = null;
let knownPaid = new Set();

// ---------------------------------------------------------------------------
// Inloggen
// ---------------------------------------------------------------------------
$('loginForm').onsubmit = async e => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(e.target));
  $('loginError').textContent = '';
  const { error } = await db.auth.signInWithPassword({ email: f.email, password: f.password });
  if (error) $('loginError').textContent = 'Inloggen mislukt: controleer e-mail en wachtwoord.';
};

db.auth.onAuthStateChange((_event, session) => { setTimeout(() => showSession(session), 0); });

async function showSession(session) {
  if (!session) {
    $('loginForm').hidden = false;
    $('app').hidden = true;
    $('who').textContent = '';
    $('noAdmin')?.remove();
    if (channel) { db.removeChannel(channel); channel = null; }
    return;
  }
  const { data: isAdmin } = await db.rpc('is_admin');
  $('who').innerHTML = esc(session.user.email) + ' · <button class="small-btn" id="logout">Uitloggen</button>';
  $('logout').onclick = () => db.auth.signOut();
  if (!isAdmin) {
    $('loginForm').hidden = true;
    $('app').hidden = true;
    $('noAdmin')?.remove();
    document.querySelector('.admin').insertAdjacentHTML('beforeend', '<p class="card error" id="noAdmin">Dit account is geen beheerder. Voeg het toe aan de tabel <code>admins</code> (zie README).</p>');
    return;
  }
  $('noAdmin')?.remove();
  $('loginForm').hidden = true;
  $('app').hidden = false;
  await loadOrders(true);
  await loadMenu();
  if (!channel) {
    channel = db.channel('orders')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => loadOrders())
      .subscribe();
  }
}

// ---------------------------------------------------------------------------
// Tabs
// ---------------------------------------------------------------------------
document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => {
  document.querySelectorAll('[data-tab]').forEach(x => x.classList.toggle('active', x === b));
  $('ordersTab').hidden = b.dataset.tab !== 'orders';
  $('menuTab').hidden = b.dataset.tab !== 'menu';
});

// ---------------------------------------------------------------------------
// Bestellingen
// ---------------------------------------------------------------------------
$('orderFilter').onchange = () => loadOrders();

function beep() {
  if (!$('soundOn').checked) return;
  try {
    const ctx = new AudioContext();
    const o = ctx.createOscillator();
    o.frequency.value = 880;
    o.connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.4);
  } catch {}
}

async function loadOrders(first = false) {
  let q = db.from('orders')
    .select('id, order_number, customer_name, phone, email, pickup_time, note, total_cents, status, created_at, order_items(name, flavour, qty, unit_price_cents)')
    .order('created_at', { ascending: false })
    .limit(200);
  const filter = $('orderFilter').value;
  if (filter === 'open') q = q.in('status', ['paid', 'preparing', 'ready']);
  if (filter === 'today') { const d = new Date(); d.setHours(0, 0, 0, 0); q = q.gte('created_at', d.toISOString()); }

  const { data, error } = await q;
  if (error) { $('orders').innerHTML = '<p class="error">' + esc(error.message) + '</p>'; return; }

  const paidNow = data.filter(o => o.status === 'paid').map(o => o.id);
  if (!first && paidNow.some(id => !knownPaid.has(id))) beep();
  knownPaid = new Set([...knownPaid, ...paidNow]);

  $('orders').innerHTML = data.length ? data.map(o => {
    const next = NEXT[o.status];
    const canCancel = ['paid', 'preparing', 'ready'].includes(o.status);
    return '<article class="card order"><div class="order-head"><div><h3>#' + o.order_number + ' · ' + esc(o.customer_name) + '</h3>' +
      '<div class="muted">' + time(o.created_at) + ' · ophalen: <strong>' + (o.pickup_time === 'asap' ? 'zo snel mogelijk' : esc(o.pickup_time)) + '</strong> · ' +
      '<a href="tel:' + esc(o.phone) + '">' + esc(o.phone) + '</a>' + (o.email ? ' · ' + esc(o.email) : '') + '</div></div>' +
      '<div><span class="badge ' + o.status + '">' + STATUS[o.status] + '</span> <strong>' + euro(o.total_cents) + '</strong></div></div>' +
      '<ul>' + o.order_items.map(i => '<li>' + i.qty + '× ' + esc(i.name) + (i.flavour ? ' <span class="muted">(' + esc(i.flavour) + ')</span>' : '') + '</li>').join('') + '</ul>' +
      (o.note ? '<p class="muted">Opmerking: ' + esc(o.note) + '</p>' : '') +
      '<div class="row-actions">' +
      (next ? '<button data-status="' + next[0] + '" data-id="' + o.id + '">' + next[1] + '</button>' : '') +
      (canCancel ? '<button data-status="cancelled" data-id="' + o.id + '">Annuleren</button>' : '') +
      '</div></article>';
  }).join('') : '<p class="muted">Geen bestellingen.</p>';
}

$('orders').onclick = async e => {
  const b = e.target.closest('[data-status]');
  if (!b) return;
  if (b.dataset.status === 'cancelled' && !confirm('Bestelling annuleren? Let op: een terugbetaling doe je zelf in het Mollie-dashboard.')) return;
  b.disabled = true;
  const { error } = await db.from('orders').update({ status: b.dataset.status }).eq('id', b.dataset.id);
  if (error) alert('Opslaan mislukt: ' + error.message);
  loadOrders();
};

// ---------------------------------------------------------------------------
// Menu
// ---------------------------------------------------------------------------
function menuRow(m = {}) {
  const cats = CATEGORIES.includes(m.category) || !m.category ? CATEGORIES : [...CATEGORIES, m.category];
  return '<tr data-id="' + esc(m.id || '') + '">' +
    '<td><input type="text" name="name" value="' + esc(m.name) + '" maxlength="80" required></td>' +
    '<td><select name="category">' + cats.map(c => '<option' + (c === m.category ? ' selected' : '') + '>' + esc(c) + '</option>').join('') + '</select></td>' +
    '<td><input type="number" name="price" step="0.01" min="0" value="' + (m.price_cents != null ? (m.price_cents / 100).toFixed(2) : '') + '" required></td>' +
    '<td><textarea name="description" rows="2" maxlength="300">' + esc(m.description) + '</textarea></td>' +
    '<td><input type="text" name="image" value="' + esc(m.image) + '" placeholder="bijv. hero.webp" maxlength="300"></td>' +
    '<td><input type="checkbox" name="has_flavours"' + (m.has_flavours ? ' checked' : '') + '></td>' +
    '<td><input type="checkbox" name="available"' + (m.available !== false ? ' checked' : '') + '></td>' +
    '<td><input type="number" name="sort" value="' + (m.sort ?? 100) + '"></td>' +
    '<td><button class="small-btn" data-save>Opslaan</button> <button class="small-btn" data-delete>Verwijderen</button></td></tr>';
}

async function loadMenu() {
  const { data, error } = await db.from('menu_items').select('*').order('sort').order('name');
  if (error) { $('menuError').textContent = error.message; return; }
  $('menuRows').innerHTML = data.map(menuRow).join('');
}

$('addItem').onclick = () => $('menuRows').insertAdjacentHTML('beforeend', menuRow());

$('menuRows').onclick = async e => {
  const row = e.target.closest('tr');
  if (!row) return;
  const id = row.dataset.id;
  $('menuError').textContent = '';

  if (e.target.matches('[data-delete]')) {
    if (!id) { row.remove(); return; }
    if (!confirm('Gerecht definitief verwijderen? Tip: vink liever "Te koop" uit.')) return;
    const { error } = await db.from('menu_items').delete().eq('id', id);
    if (error) $('menuError').textContent = error.message; else row.remove();
    return;
  }

  if (e.target.matches('[data-save]')) {
    const v = n => row.querySelector('[name=' + n + ']');
    const price = Math.round(parseFloat(String(v('price').value).replace(',', '.')) * 100);
    if (!v('name').value.trim() || !Number.isFinite(price) || price < 0) { $('menuError').textContent = 'Vul een naam en een geldige prijs in.'; return; }
    const item = {
      name: v('name').value.trim(), category: v('category').value, price_cents: price,
      description: v('description').value.trim(), image: v('image').value.trim(),
      has_flavours: v('has_flavours').checked, available: v('available').checked, sort: parseInt(v('sort').value, 10) || 0,
    };
    const { data, error } = id
      ? await db.from('menu_items').update(item).eq('id', id).select().single()
      : await db.from('menu_items').insert(item).select().single();
    if (error) { $('menuError').textContent = error.message; return; }
    row.outerHTML = menuRow(data);
  }
};
