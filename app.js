const CONFIG = window.BRASCO_CONFIG || {};
const LIVE = Boolean(CONFIG.supabaseUrl && CONFIG.supabaseAnonKey);
const API = (CONFIG.supabaseUrl || '').replace(/\/$/, '');
const CART_KEY = 'brasco-cart-v2';

const categories = ['Alle gerechten', 'Peri Peri', 'BBQ', 'Loaded Potatoes', 'Meal Deals', 'Sides & Drinks'];
const flavours = ['Lemon & Herb', 'Mild', 'Hot', 'Xtra Hot'];
const flavourInfo = [
  {color:'#3fa544',level:'FRIS & KRUIDIG',description:'Fris en kruidig, zonder nadruk op pit.'},
  {color:'#f2b01e',level:'ZACHT PITTIG',description:'Een toegankelijke peri peri smaak met een zachte kick.'},
  {color:'#f26a1f',level:'PITTIG',description:'Een uitgesproken peri peri smaak voor wie van pit houdt.'},
  {color:'#d8141b',level:'EXTRA PITTIG',description:'Onze extra pittige keuze voor liefhebbers van warmte.'}
];
const categoryArt = ["<svg viewBox=\"0 0 64 48\" fill=\"none\" aria-hidden=\"true\"><path d=\"M10 15h44M10 24h44M10 33h44M17 10v28M32 10v28M47 10v28\" stroke=\"currentColor\" stroke-width=\"2.1\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>","<svg viewBox=\"0 0 64 48\" fill=\"none\" aria-hidden=\"true\"><path d=\"M12 30C4 18 19 5 35 9c11 3 17 10 12 20-4 9-17 12-28 7l-4 5-7-5 4-6ZM22 16c7-4 15-3 20 3\" stroke=\"currentColor\" stroke-width=\"2.1\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>","<svg viewBox=\"0 0 64 48\" fill=\"none\" aria-hidden=\"true\"><path d=\"M12 13c6-6 28-5 39 5l-7 19c-15 3-27-1-36-11l4-13ZM20 14l-8 15m17-13-9 19m19-15-9 18m18-15-7 13\" stroke=\"currentColor\" stroke-width=\"2.1\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>","<svg viewBox=\"0 0 64 48\" fill=\"none\" aria-hidden=\"true\"><path d=\"M7 25c0-11 13-17 25-17s25 6 25 17-11 15-25 15S7 36 7 25Zm8-4 9 6 8-11 8 11 9-6M17 31h30\" stroke=\"currentColor\" stroke-width=\"2.1\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>","<svg viewBox=\"0 0 64 48\" fill=\"none\" aria-hidden=\"true\"><path d=\"M6 17h52l-6 24H12L6 17Zm4 0 12-9h20l12 9M24 25h16M27 33h10\" stroke=\"currentColor\" stroke-width=\"2.1\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>","<svg viewBox=\"0 0 64 48\" fill=\"none\" aria-hidden=\"true\"><path d=\"M8 16h26l-4 25H12L8 16Zm4 0 2-9m6 9V5m7 11 2-9M39 10h17l-3 31H42l-3-31Zm-2 0h21M49 10l4-7\" stroke=\"currentColor\" stroke-width=\"2.1\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>"];
let preferredFlavour = 0;
let feedbackTimer;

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
    '<button class="category ' + (selected === i ? 'active' : '') + '" data-cat="' + i + '" aria-pressed="' + (selected === i) + '"><span class="category-art">' + categoryArt[i] + '</span><span>' + esc(c) + '</span></button>').join('');
  el('categoryTitle').textContent = categories[selected];
  const shown = menu.filter(p => !selected || p.category === categories[selected]);
  el('menuCount').textContent = menu.length ? shown.length + (shown.length === 1 ? ' gerecht' : ' gerechten') : '';
  if (!menu.length) return;
  el('products').innerHTML = shown.length ? shown.map(p => {
    const img = safeImage(p.image);
    return '<article class="product ' + (img ? 'has-photo' : 'no-photo') + '">' +
      (img ? '<div class="product-media"><img loading="lazy" decoding="async" src="' + esc(img) + '" alt="' + esc(p.name) + '"></div>' : '<div class="product-media placeholder" aria-hidden="true">' + (categoryArt[categories.indexOf(p.category)] || categoryArt[0]) + '<span>' + esc(p.category) + '</span></div>') +
      '<div class="product-content"><h3>' + esc(p.name) + '</h3><p>' + esc(p.description) + '</p>' +
      '<div class="product-bottom"><strong>' + euro(p.price_cents) + '</strong>' +
      '<button class="add" data-add="' + esc(p.id) + '" aria-label="Kies ' + esc(p.name) + '">+</button></div></div></article>';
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

function add(id, flavour = '', qty = 1) {
  const found = cart.find(x => x.id === id && x.flavour === flavour);
  const previous = found ? found.qty : 0;
  const next = Math.min(previous + qty, 50);
  if (found) found.qty = next; else cart.push({ id, flavour, qty: next });
  drawCart();
  const feedback = el('cartFeedback');
  feedback.textContent = next === previous ? 'Maximum aantal bereikt' : (next - previous) + ' × ' + findItem(id).name + ' toegevoegd';
  feedback.classList.add('visible');
  clearTimeout(feedbackTimer); feedbackTimer = setTimeout(() => feedback.classList.remove('visible'), 2600);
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
  const img = safeImage(item.image);
  const choices = item.has_flavours ? '<fieldset class="flavour-options"><legend>Kies jouw smaak</legend>' +
    flavours.map((f,i) => '<label style="--choice:' + flavourInfo[i].color + '"><input type="radio" name="flavour" value="' + esc(f) + '" ' + (i===preferredFlavour?'checked':'') + '><span class="choice-dot"></span><span>' + esc(f) + '<small>' + esc(flavourInfo[i].level) + '</small></span></label>').join('') + '</fieldset>' : '';
  openModal(item.name, (img ? '<div class="modal-photo"><img src="' + esc(img) + '" alt="' + esc(item.name) + '"></div>' : '') +
    '<p class="modal-description">' + esc(item.description) + '</p>' + choices +
    '<div class="modal-quantity"><span>Aantal</span><div><button type="button" id="qtyDown" aria-label="Minder">−</button><output id="modalQty">1</output><button type="button" id="qtyUp" aria-label="Meer">+</button></div></div>' +
    '<button type="button" class="primary full" id="confirmAdd">Toevoegen · ' + euro(item.price_cents) + '</button>');
  let qty=1;
  const refresh = () => { el('modalQty').textContent=qty; el('qtyDown').disabled=qty<=1; el('qtyUp').disabled=qty>=50; el('confirmAdd').textContent='Toevoegen · '+euro(item.price_cents*qty); };
  el('qtyDown').onclick=()=>{qty=Math.max(1,qty-1);refresh();};
  el('qtyUp').onclick=()=>{qty=Math.min(50,qty+1);refresh();};
  el('confirmAdd').onclick = () => {
    const flavour = item.has_flavours ? document.querySelector('[name=flavour]:checked').value : '';
    add(id, flavour, qty); el('modal').close();
  };
  refresh();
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
  if (d.cat !== undefined) { selected = +d.cat; drawMenu(); const active=el('categories').querySelector('.active'); if(active) active.focus({preventScroll:true}); }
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

function showFlavour(i, commit=false) {
  if (!flavourInfo[i]) return;
  const section=el('flavours');
  section.dataset.flavour=String(i);
  section.style.setProperty('--selected-flavour',flavourInfo[i].color);
  el('flavourLevel').textContent=flavourInfo[i].level;
  el('flavourName').textContent=flavours[i];
  el('flavourDescription').textContent=flavourInfo[i].description;
  if(commit) preferredFlavour=i;
  document.querySelectorAll('[data-flavour-index]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.flavourIndex===i)));
}
document.querySelectorAll('[data-flavour-index]').forEach(b=>{
  b.addEventListener('click',()=>showFlavour(+b.dataset.flavourIndex,true));
  b.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')showFlavour(+b.dataset.flavourIndex);});
  b.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')showFlavour(preferredFlavour);});
});
el('flavourMenu').addEventListener('click',()=>{selected=1;drawMenu();});
showFlavour(0,true);
