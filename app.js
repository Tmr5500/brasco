const CONFIG = window.BRASCO_CONFIG || {};
const LIVE = Boolean(CONFIG.supabaseUrl && CONFIG.supabaseAnonKey);
const API = (CONFIG.supabaseUrl || '').replace(/\/$/, '');
const CART_KEY = 'brasco-cart-v2';

const categories = ['Alle gerechten', 'Peri Peri', 'BBQ', 'Loaded Potatoes', 'Meal Deals', 'Sides & Drinks'];
const flavours = ['Lemon & Herb', 'Mild', 'Hot', 'Xtra Hot'];

// Demo-menu, alleen gebruikt zolang Supabase niet is ingesteld (zie config.js).
const demoMenu = [
  ['demo-1', 'Half Chicken', 'Peri Peri', 895, 'Halve gegrilde kip met jouw favoriete smaak.', 'hero.webp', true],
  ['demo-2', 'Whole Chicken', 'Peri Peri', 1595, 'Hele gegrilde kip, om samen te delen.', 'hero.webp', true],
  ['demo-3', 'Chicken Wings', 'Peri Peri', 695, 'Gegrilde wings met peri peri marinade.', '', true],
  ['demo-4', 'BBQ Ribs', 'BBQ', 1295, 'Ribs met BBQ smaak.', '', false],
  ['demo-5', 'BBQ Worst', 'BBQ', 495, 'Gegrilde BBQ worst.', '', false],
  ['demo-6', 'Loaded Potato', 'Loaded Potatoes', 995, 'Gevulde aardappel met toppings.', '', false],
  ['demo-7', 'Family Meal', 'Meal Deals', 2995, 'Kip met bijgerechten om te delen.', '', false],
  ['demo-8', 'Peri Fries', 'Sides & Drinks', 350, 'Friet met peri peri kruiden.', '', false],
  ['demo-9', 'Drankje', 'Sides & Drinks', 250, 'Een verfrissend drankje.', '', false],
].map(([id, name, category, price_cents, description, image, has_flavours]) => ({ id, name, category, price_cents, description, image, has_flavours }));

let menu = [];
let selected = 0;
let cart = [];
try {
  cart = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
  if (!Array.isArray(cart)) cart = [];
} catch { cart = []; }

const el = id => document.getElementById(id);
const euro = cents => new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' }).format(cents / 100);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const findItem = id => menu.find(m => m.id === id);
const safeImage = src => /^[\w./-]+$|^https:\/\//.test(src || '') ? src : '';

async function loadMenu() {
  if (!LIVE) { menu = demoMenu; return; }
  try {
    const res = await fetch(API + '/rest/v1/menu_items?select=id,name,category,price_cents,description,image,has_flavours&available=eq.true&order=sort,name', {
      headers: { apikey: CONFIG.supabaseAnonKey, Authorization: 'Bearer ' + CONFIG.supabaseAnonKey },
    });
    if (!res.ok) throw new Error(res.status);
    menu = await res.json();
  } catch (err) {
    console.error('Menu laden mislukt', err);
    menu = [];
    el('products').innerHTML = '<p>Het menu kon niet worden geladen. Probeer het later opnieuw.</p>';
  }
}

function drawMenu() {
  el('categories').innerHTML = categories.map((c, i) =>
    '<button class="category ' + (selected === i ? 'active' : '') + '" data-cat="' + i + '" aria-pressed="' + (selected === i) + '">' + esc(c) + '</button>').join('');
  el('categoryTitle').textContent = selected ? categories[selected] : 'Onze aanraders';
  const shown = menu.filter(p => !selected || p.category === categories[selected]);
  if (!menu.length) return;
  el('products').innerHTML = shown.length ? shown.map(p => {
    const img = safeImage(p.image);
    return '<article class="product">' +
      (img ? '<img src="' + esc(img) + '" alt="' + esc(p.name) + '">' : '<div class="placeholder"><span>' + esc(p.category) + '</span></div>') +
      '<div class="product-content"><h3>' + esc(p.name) + '</h3><p>' + esc(p.description) + '</p>' +
      '<div class="product-bottom"><strong>' + euro(p.price_cents) + '</strong>' +
      '<button class="add" data-add="' + esc(p.id) + '" aria-label="Voeg ' + esc(p.name) + ' toe">+</button></div></div></article>';
  }).join('') : '<p>Geen gerechten in deze categorie.</p>';
}

function drawCart() {
  if (!menu.length) return;
  cart = cart.filter(x => { const item = findItem(x.id); return item && (!item.has_flavours || flavours.includes(x.flavour)); }); // verwijder vervallen producten en smaken
  const count = cart.reduce((a, x) => a + x.qty, 0);
  const total = cart.reduce((a, x) => a + findItem(x.id).price_cents * x.qty, 0);
  el('count').textContent = count;
  el('cartItems').innerHTML = cart.length ? cart.map((x, i) => {
    const item = findItem(x.id);
    return '<div class="cart-row"><div><strong>' + esc(item.name) + '</strong><br><small>' + esc(x.flavour) + '</small>' +
      '<div class="quantity"><button data-minus="' + i + '" aria-label="Minder">−</button> ' + x.qty +
      ' <button data-plus="' + i + '" aria-label="Meer">+</button></div></div><strong>' + euro(item.price_cents * x.qty) + '</strong></div>';
  }).join('') : '<p>Je winkelmandje is nog leeg.</p>';
  el('total').textContent = euro(total);
  el('checkout').disabled = !count;
  el('mobileCount').textContent = count;
  el('mobileTotal').textContent = el('total').textContent;
  el('mobileCart').hidden = !count;
  try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch {}
}

function add(id, flavour = '') {
  const found = cart.find(x => x.id === id && x.flavour === flavour);
  if (found) found.qty = Math.min(found.qty + 1, 50); else cart.push({ id, flavour, qty: 1 });
  drawCart();
}

function openModal(title, html) {
  el('modalTitle').textContent = title;
  el('modalBody').innerHTML = html;
  el('modal').onsubmit = e => e.preventDefault();
  el('modal').showModal();
}

function choose(id) {
  const item = findItem(id);
  if (!item) return;
  if (!item.has_flavours) { add(id); return; }
  openModal(item.name, '<p>Kies jouw flavour</p><div class="options">' +
    flavours.map((f, i) => '<label><input type="radio" name="flavour" value="' + esc(f) + '" ' + (!i ? 'checked' : '') + '> ' + esc(f) + '</label>').join('') +
    '</div><button type="button" class="primary full" id="confirmAdd">Toevoegen · ' + euro(item.price_cents) + '</button>');
  el('confirmAdd').onclick = () => {
    add(id, document.querySelector('[name=flavour]:checked').value);
    el('modal').close();
  };
}

function pickupOptions() {
  // "Zo snel mogelijk" plus tijdvakken van 15 minuten voor de komende 3 uur.
  const opts = ['<option value="asap">Zo snel mogelijk</option>'];
  const t = new Date(Date.now() + 30 * 60000);
  t.setMinutes(Math.ceil(t.getMinutes() / 15) * 15, 0, 0);
  for (let i = 0; i < 12; i++) {
    const v = String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0');
    opts.push('<option value="' + v + '">' + v + '</option>');
    t.setMinutes(t.getMinutes() + 15);
  }
  return opts.join('');
}

function checkout() {
  if (!LIVE) {
    openModal('Bestelling ophalen', '<p>Afhalen bij Brasco Kraaiennest.</p><p>Dit is een demo: online bestellen is nog niet ingesteld.</p>' +
      '<button type="button" class="primary full" id="backToMenu">Terug naar menu</button>');
    el('backToMenu').onclick = () => el('modal').close();
    return;
  }
  const total = el('total').textContent;
  openModal('Bestelling afronden',
    '<p>Afhalen bij Brasco Kraaiennest. Je betaalt veilig online via iDEAL of een andere methode.</p>' +
    '<div class="checkout-form">' +
    '<label>Naam<input name="name" required maxlength="80" autocomplete="name"></label>' +
    '<label>Telefoonnummer<input name="phone" type="tel" required pattern="[\\d+ \\(\\)\\-]{6,20}" autocomplete="tel"></label>' +
    '<label>E-mail (optioneel)<input name="email" type="email" maxlength="120" autocomplete="email"></label>' +
    '<label>Ophaaltijd<select name="pickupTime">' + pickupOptions() + '</select></label>' +
    '<label>Opmerking (optioneel)<textarea name="note" maxlength="300" rows="2"></textarea></label>' +
    '</div><p class="form-error" id="checkoutError" role="alert"></p>' +
    '<button type="submit" class="primary full" id="payButton">Betalen · ' + esc(total) + '</button>');
  el('modal').onsubmit = async e => {
    e.preventDefault();
    const form = e.target;
    const data = Object.fromEntries(new FormData(form));
    const button = el('payButton');
    button.disabled = true;
    button.textContent = 'Even geduld…';
    el('checkoutError').textContent = '';
    try {
      const res = await fetch(API + '/functions/v1/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: CONFIG.supabaseAnonKey },
        body: JSON.stringify({ items: cart, customer: data }),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok || !out.checkoutUrl) throw new Error(out.error || 'Er ging iets mis. Probeer het opnieuw.');
      location.href = out.checkoutUrl;
    } catch (err) {
      el('checkoutError').textContent = err.message;
      button.disabled = false;
      button.textContent = 'Betalen · ' + total;
    }
  };
}

document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (d.cat !== undefined) { selected = +d.cat; drawMenu(); }
  if (d.add !== undefined) choose(d.add);
  if (d.plus !== undefined) { cart[+d.plus].qty = Math.min(cart[+d.plus].qty + 1, 50); drawCart(); }
  if (d.minus !== undefined) { const i = +d.minus; if (--cart[i].qty === 0) cart.splice(i, 1); drawCart(); }
});

el('cartToggle').onclick = () => {
  el('cart').classList.add('open');
  if (innerWidth > 850) el('cart').scrollIntoView({ block: 'center', behavior: 'smooth' });
};
el('mobileCart').onclick = () => el('cartToggle').click();
el('closeCart').onclick = () => el('cart').classList.remove('open');
el('modalClose').onclick = () => el('modal').close();
el('checkout').onclick = checkout;
el('cartNote').textContent = LIVE ? 'Afhalen · betalen via iDEAL' : 'Demo · Er wordt nog geen echte bestelling geplaatst.';

loadMenu().then(() => { drawMenu(); drawCart(); });
drawMenu();
