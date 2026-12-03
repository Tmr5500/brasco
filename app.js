const CONFIG = window.BRASCO_CONFIG || {};
const LIVE = Boolean(CONFIG.supabaseUrl && CONFIG.supabaseAnonKey);
const API = (CONFIG.supabaseUrl || '').replace(/\/$/, '');
const CART_KEY = 'brasco-cart-v2';

const categories = ["Alle gerechten","Meal Deals","Sharing Platters","Losse porties","Sides","Loaded Potatoes"];
const flavours = ['Lemon & Herb', 'Mild', 'Hot', 'Xtra Hot'];
const flavourInfo = [
  {color:'#3fa544',level:'FRIS & KRUIDIG',description:'Fris en kruidig, zonder nadruk op pit.'},
  {color:'#f2b01e',level:'ZACHT PITTIG',description:'Een toegankelijke peri peri smaak met een zachte kick.'},
  {color:'#f26a1f',level:'PITTIG',description:'Een uitgesproken peri peri smaak voor wie van pit houdt.'},
  {color:'#d8141b',level:'EXTRA PITTIG',description:'Onze extra pittige keuze voor liefhebbers van warmte.'}
];
const categoryDesign = [{"label":"Het complete menu","title":"Alles","note":"Alle gerechten"},{"label":"Voor jezelf","title":"Meal Deals","note":"Een complete maaltijd"},{"label":"Samen genieten","title":"Sharing Platters","note":"Meer om te delen"},{"label":"Van de grill","title":"Losse porties","note":"Jouw favorieten"},{"label":"Iets erbij","title":"Sides","note":"Maak het compleet"},{"label":"Rijk gevuld","title":"Loaded Potatoes","note":"Jouw favoriete toppings"}];
let preferredFlavour = 0;
let feedbackTimer;

// Menu overgenomen van de vier aangeleverde Brasco-menuschermen.
const sideChoices = ["Fries","Peri rice","Peri fries","Coleslaw","Krieltjes","BBQ mais"];
const sauceChoices = ["Spicy mayo","Peri mayo","Garlic mayo","Hot chilli","Brasco saus","Honing mosterd","BBQ saus"];
const demoMenu = [
  [
    "meal-bout",
    "Kippen bout",
    "Meal Deals",
    1250,
    "Incl. 1 side & 2 saus.",
    true,
    1,
    2,
    "Peri Peri"
  ],
  [
    "meal-half",
    "Halve kip",
    "Meal Deals",
    1350,
    "Incl. 1 side & 2 saus.",
    true,
    1,
    2,
    "Peri Peri"
  ],
  [
    "meal-strips",
    "Filet strips",
    "Meal Deals",
    1350,
    "5 strips, incl. 1 side & 2 saus.",
    true,
    1,
    2,
    "Peri Peri"
  ],
  [
    "meal-wings",
    "Wings",
    "Meal Deals",
    1250,
    "6 wings, incl. 1 side & 2 saus.",
    true,
    1,
    2,
    "Peri Peri"
  ],
  [
    "meal-ribs",
    "BBQ spare ribs",
    "Meal Deals",
    1500,
    "Incl. 1 side & 2 saus.",
    false,
    1,
    2,
    "BBQ Specials"
  ],
  [
    "meal-ribsaus",
    "Ribs ‘n Sausage",
    "Meal Deals",
    1750,
    "Incl. 1 side & 2 saus.",
    false,
    1,
    2,
    "BBQ Specials"
  ],
  [
    "share-whole",
    "Hele kip",
    "Sharing Platters",
    2250,
    "Incl. 2 side & 6 saus.",
    true,
    2,
    6,
    ""
  ],
  [
    "share-mix",
    "Mix platter",
    "Sharing Platters",
    2750,
    "2 bout + 5 strips + 5 wings, incl. 2 side & 6 saus.",
    true,
    2,
    6,
    ""
  ],
  [
    "share-wings",
    "Wings platter",
    "Sharing Platters",
    2500,
    "15 wings, incl. 2 side & 6 saus.",
    true,
    2,
    6,
    ""
  ],
  [
    "share-family",
    "Family platter",
    "Sharing Platters",
    3500,
    "1 hele kip + 5 strips + 5 wings, incl. 2 side & saus.",
    true,
    2,
    0,
    ""
  ],
  [
    "share-mega",
    "Mega platter",
    "Sharing Platters",
    4500,
    "2 hele kip + 5 strips + 5 wings, incl. 2 side & saus.",
    true,
    2,
    0,
    ""
  ],
  [
    "share-bbq",
    "BBQ special platter",
    "Sharing Platters",
    4000,
    "2 bout + 5 strips + 5 wings + 5 ribs + 2 BBQ worst, incl. 2 side & 6 saus.",
    true,
    2,
    6,
    ""
  ],
  [
    "loose-bout",
    "Kippenbout",
    "Losse porties",
    450,
    "",
    true,
    0,
    0,
    ""
  ],
  [
    "loose-whole",
    "Hele kip",
    "Losse porties",
    1350,
    "",
    true,
    0,
    0,
    ""
  ],
  [
    "loose-ribs",
    "Ribs",
    "Losse porties",
    1350,
    "",
    false,
    0,
    0,
    ""
  ],
  [
    "loose-sausage",
    "BBQ worst",
    "Losse porties",
    350,
    "",
    false,
    0,
    0,
    ""
  ],
  [
    "loose-strips",
    "Strips",
    "Losse porties",
    750,
    "",
    true,
    0,
    0,
    ""
  ],
  [
    "loose-wings",
    "Wings",
    "Losse porties",
    750,
    "",
    true,
    0,
    0,
    ""
  ],
  [
    "side-0",
    "Fries",
    "Sides",
    395,
    "",
    false,
    0,
    0,
    ""
  ],
  [
    "side-1",
    "Peri fries",
    "Sides",
    395,
    "",
    false,
    0,
    0,
    ""
  ],
  [
    "side-2",
    "Coleslaw",
    "Sides",
    395,
    "",
    false,
    0,
    0,
    ""
  ],
  [
    "side-3",
    "BBQ mais",
    "Sides",
    395,
    "",
    false,
    0,
    0,
    ""
  ],
  [
    "side-4",
    "Peri rice",
    "Sides",
    395,
    "",
    false,
    0,
    0,
    ""
  ],
  [
    "side-5",
    "Krieltjes",
    "Sides",
    395,
    "",
    false,
    0,
    0,
    ""
  ],
  [
    "potato-0",
    "Pulled chicken",
    "Loaded Potatoes",
    995,
    "Incl. toppings en saus naar keuze.",
    false,
    0,
    0,
    "Signature Specials"
  ],
  [
    "potato-1",
    "Peri chicken",
    "Loaded Potatoes",
    995,
    "Incl. toppings en saus naar keuze.",
    false,
    0,
    0,
    "Signature Specials"
  ],
  [
    "potato-2",
    "Hete kip",
    "Loaded Potatoes",
    995,
    "Incl. toppings en saus naar keuze.",
    false,
    0,
    0,
    "Signature Specials"
  ],
  [
    "potato-3",
    "BBQ worst",
    "Loaded Potatoes",
    995,
    "Incl. toppings en saus naar keuze.",
    false,
    0,
    0,
    "Signature Specials"
  ],
  [
    "potato-4",
    "Vega",
    "Loaded Potatoes",
    950,
    "Incl. toppings en saus naar keuze.",
    false,
    0,
    0,
    "Signature Specials"
  ],
  [
    "potato-5",
    "Create your own",
    "Loaded Potatoes",
    1395,
    "Stel zelf je loaded potato samen.",
    false,
    0,
    0,
    "Create your own"
  ]
].map(([id,name,category,price_cents,description,has_flavours,side_count,sauce_count,group])=>({id,name,category,price_cents,description,has_flavours,side_count,sauce_count,group,image:({"side-3":"IMG_1872.JPG","meal-ribs":"IMG_1881.JPG","loose-ribs":"IMG_1881.JPG","share-whole":"IMG_1890.JPG","loose-whole":"IMG_1890.JPG","meal-bout":"IMG_1895.jpg","loose-bout":"IMG_1895.jpg","meal-wings":"IMG_1906.jpg","loose-wings":"IMG_1906.jpg","loose-sausage":"IMG_1930.jpg","meal-strips":"IMG_1915.jpg","loose-strips":"IMG_1915.jpg","meal-half":"IMG_1890.JPG","side-0":"ChatGPT-afbeelding 3 dec 2026, 17_40_34.png","side-2":"brasco-coleslaw.jpg","side-4":"Gouden peri rijst in zwarte kom.png"})[id]||''}));
const menuSpec=(p)=>demoMenu.find(m=>m.name===p.name&&m.category===p.category)||{};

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
const safeImage = src => {
  if (typeof src !== 'string' || !src) return '';
  if (/^https:\/\//i.test(src)) return src;
  if (!/^[\w./ ,()-]+$/.test(src) || src.startsWith('/') || src.split('/').includes('..')) return '';
  return src.split('/').map(encodeURIComponent).join('/');
};
const productPhotos = p => {
  if (p.id === 'meal-ribsaus' || (p.category === 'Meal Deals' && /ribs.*(?:sausage|worst)/i.test(p.name))) {
    return [{src:'IMG_1881.JPG',alt:'BBQ ribs'},{src:'IMG_1930.jpg',alt:'BBQ worst'}];
  }
  const src = safeImage(p.image);
  return src ? [{src,alt:p.name}] : [];
};
const photoMarkup = (photos, cls, lazy=false) => photos.length ? '<div class="'+cls+(photos.length>1?' photo-duo':'')+'">'+photos.map(p=>'<img '+(lazy?'loading="lazy" decoding="async" ':'')+'src="'+esc(p.src)+'" alt="'+esc(p.alt)+'">').join('')+'</div>' : '';


async function loadMenu() {
  if (!LIVE) { menu = demoMenu; return; }
  try {
    const res = await fetch(API + '/rest/v1/menu_items?select=id,name,category,price_cents,description,image,has_flavours&available=eq.true&order=sort,name', {
      headers: { apikey: CONFIG.supabaseAnonKey, Authorization: 'Bearer ' + CONFIG.supabaseAnonKey },
    });
    if (!res.ok) throw new Error(res.status);
    menu = (await res.json()).map(p=>{const spec=menuSpec(p);return {...spec,...p,image:spec.image||p.image||''};});
  } catch (err) {
    console.error('Menu laden mislukt', err);
    menu = [];
    el('products').innerHTML = '<p>Het menu kon niet worden geladen. Probeer het later opnieuw.</p>';
  }
}

function drawMenu() {
  const previousCategoryScroll=el('categories').scrollLeft;
  el('categories').innerHTML = categories.map((c, i) => {
    const design = categoryDesign[i];
    const count = i === 0 ? menu.length : menu.filter(p => p.category === c).length;
    const active = selected === i;
    return '<button type="button" class="category category-'+i+(active?' active':'')+'" data-cat="'+i+'" aria-pressed="'+active+'" aria-label="'+esc(c)+'">'+
      '<span class="cat-top"><span class="cat-index" aria-hidden="true">'+String(i+1).padStart(2,'0')+'</span><span class="cat-count">'+count+' '+(count===1?'gerecht':'gerechten')+'</span></span>'+
      '<span class="cat-label">'+esc(design.label)+'</span><strong class="cat-title">'+esc(design.title)+'</strong>'+
      '<span class="cat-bottom"><span class="cat-note">'+esc(design.note)+'</span><span class="cat-arrow" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="'+(active?'m5 12 4 4 10-10':'M5 12h14m-6-6 6 6-6 6')+'" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span></span></button>';
  }).join('');
  el('categories').scrollLeft=previousCategoryScroll;
  el('categoryTitle').textContent = categories[selected];
  const shown = menu.filter(p => !selected || p.category === categories[selected]);
  el('menuCount').textContent = menu.length ? shown.length + (shown.length === 1 ? ' gerecht' : ' gerechten') : '';
  if (!menu.length) return;
  const render = p => {
    const photos = productPhotos(p);
    return '<article class="product '+(photos.length?'has-photo':'no-photo')+'">'+
      photoMarkup(photos,'product-media',true)+
      '<div class="product-content"><h3>'+esc(p.name)+'</h3>'+(p.description?'<p>'+esc(p.description)+'</p>':'')+
      '<div class="product-bottom"><strong>'+euro(p.price_cents)+'</strong><button class="add" data-add="'+esc(p.id)+'" aria-label="Kies '+esc(p.name)+'">+</button></div></div></article>';
  };
  const groups = new Map();
  shown.forEach(p=>{const key=selected?(p.group||''):(p.category+(p.group?' · '+p.group:''));if(!groups.has(key))groups.set(key,[]);groups.get(key).push(p);});
  el('products').innerHTML = shown.length ? [...groups].map(([label,products])=>'<section class="menu-group">'+(label?'<h4>'+esc(label)+'</h4>':'')+'<div class="group-grid">'+products.map(render).join('')+'</div></section>').join('') : '<p>Geen gerechten in deze categorie.</p>';

}

function drawCart() {
  if (!menu.length) return;
  cart = cart.filter(x => { const item = findItem(x.id); return item && (!item.has_flavours || flavours.includes(x.flavour)); }); // verwijder vervallen producten en smaken
  const count = cart.reduce((a, x) => a + x.qty, 0);
  const total = cart.reduce((a, x) => a + (findItem(x.id).price_cents + (x.extraMeat && findItem(x.id).category==='Loaded Potatoes'?350:0)) * x.qty, 0);
  el('count').textContent = count;
  el('cartItems').innerHTML = cart.length ? cart.map((x, i) => {
    const item = findItem(x.id);
    return '<div class="cart-row"><div><strong>' + esc(item.name) + '</strong><br><small>' + esc([x.flavour,...(x.sides||[]),...(x.sauces||[]),x.extraMeat?'Extra vlees':'',x.toppings?'Toppings: '+x.toppings:''].filter(Boolean).join(' · ')) + '</small>' +
      '<div class="quantity"><button data-minus="' + i + '" aria-label="Minder">−</button> ' + x.qty +
      ' <button data-plus="' + i + '" aria-label="Meer">+</button></div></div><strong>' + euro((item.price_cents+(x.extraMeat&&item.category==='Loaded Potatoes'?350:0))*x.qty) + '</strong></div>';
  }).join('') : '<p>Je winkelmandje is nog leeg.</p>';
  el('total').textContent = euro(total);
  el('checkout').disabled = !count;
  el('mobileCount').textContent = count;
  el('mobileCountLabel').textContent = count===1?'gerecht':'gerechten';
  el('mobileTotal').textContent = el('total').textContent;
  el('mobileCart').hidden = !count;
  try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch {}
}

function add(id, flavour = '', qty = 1, options = {}) {
  const found = cart.find(x => x.id === id && x.flavour === flavour && JSON.stringify(x.sides||[])===JSON.stringify(options.sides||[]) && JSON.stringify(x.sauces||[])===JSON.stringify(options.sauces||[]) && Boolean(x.extraMeat)===Boolean(options.extraMeat) && (x.toppings||'')===(options.toppings||''));
  const previous = found ? found.qty : 0;
  const next = Math.min(previous + qty, 50);
  if (found) found.qty = next; else cart.push({ id, flavour, qty: next, ...options });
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
  const photos = productPhotos(item);
  const choices = item.has_flavours ? '<fieldset class="flavour-options"><legend>Kies jouw smaak</legend>' +
    flavours.map((f,i) => '<label style="--choice:' + flavourInfo[i].color + '"><input type="radio" name="flavour" value="' + esc(f) + '" ' + (i===preferredFlavour?'checked':'') + '><span class="choice-dot"></span><span>' + esc(f) + '<small>' + esc(flavourInfo[i].level) + '</small></span></label>').join('') + '</fieldset>' : '';
  const potato=item.category==='Loaded Potatoes';
  const selectRows=(name,choices,n,label)=>n?'<fieldset class="meal-options"><legend>'+label+'</legend>'+Array.from({length:n},(_,i)=>'<label>'+label+' '+(i+1)+'<select name="'+name+'">'+choices.map(c=>'<option>'+esc(c)+'</option>').join('')+'</select></label>').join('')+'</fieldset>':'';
  const included=selectRows('side',sideChoices,item.side_count||0,'Side')+selectRows('sauce',sauceChoices,item.sauce_count||0,'Saus');
  const potatoOptions=potato?'<fieldset class="meal-options"><legend>Jouw loaded potato</legend><label>Toppings / samenstelling<textarea id="potatoToppings" maxlength="160" placeholder="Geef je gewenste toppings door"></textarea></label>'+selectRows('sauce',sauceChoices,1,'Saus')+'<label class="extra-option"><input id="extraMeat" type="checkbox"> Extra vlees + € 3,50</label></fieldset>':'';
  openModal(item.name, photoMarkup(photos,'modal-photo') +
    '<p class="modal-description">' + esc(item.description) + '</p>' + choices + included + potatoOptions +
    '<div class="modal-quantity"><span>Aantal</span><div><button type="button" id="qtyDown" aria-label="Minder">−</button><output id="modalQty">1</output><button type="button" id="qtyUp" aria-label="Meer">+</button></div></div>' +
    '<button type="button" class="primary full" id="confirmAdd">Toevoegen · ' + euro(item.price_cents) + '</button>');
  let qty=1;
  const refresh = () => { el('modalQty').textContent=qty; el('qtyDown').disabled=qty<=1; el('qtyUp').disabled=qty>=50; el('confirmAdd').textContent='Toevoegen · '+euro((item.price_cents+(el('extraMeat')?.checked?350:0))*qty); };
  el('qtyDown').onclick=()=>{qty=Math.max(1,qty-1);refresh();};
  el('qtyUp').onclick=()=>{qty=Math.min(50,qty+1);refresh();};
  if(el('extraMeat'))el('extraMeat').onchange=refresh;
  el('confirmAdd').onclick = () => {
    const flavour = item.has_flavours ? document.querySelector('[name=flavour]:checked').value : '';
    add(id, flavour, qty,{sides:[...document.querySelectorAll('select[name=side]')].map(e=>e.value),sauces:[...document.querySelectorAll('select[name=sauce]')].map(e=>e.value),extraMeat:!!el('extraMeat')?.checked,toppings:el('potatoToppings')?.value.trim()||''}); el('modal').close();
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
  if (d.cat !== undefined) { selected = +d.cat; drawMenu(); const active=el('categories').querySelector('.active'); if(active){active.focus({preventScroll:true});if(innerWidth<=700){const rail=el('categories');rail.scrollLeft=Math.max(0,active.offsetLeft-rail.offsetLeft-(rail.clientWidth-active.offsetWidth)/2);}} }
  if (d.add !== undefined) choose(d.add);
  if (d.plus !== undefined) { cart[+d.plus].qty = Math.min(cart[+d.plus].qty + 1, 50); drawCart(); }
  if (d.minus !== undefined) { const i = +d.minus; if (--cart[i].qty === 0) cart.splice(i, 1); drawCart(); }
});

const mobileLayout=matchMedia('(max-width: 850px)');
let previousCartFocus=null;
let cartScrollY=0;
function closeCartSheet(restoreFocus=true){
  const sheet=el('cart'), wasOpen=sheet.classList.contains('open');
  sheet.classList.remove('open');
  sheet.removeAttribute('role');sheet.removeAttribute('aria-modal');
  el('cartBackdrop').hidden=true;
  el('cartToggle').removeAttribute('aria-expanded');
  const locked=document.body.classList.contains('cart-sheet-open');
  document.body.classList.remove('cart-sheet-open');
  document.body.style.removeProperty('--cart-scroll-y');
  if(locked)window.scrollTo({top:cartScrollY,behavior:'instant'});
  if(wasOpen&&restoreFocus&&previousCartFocus?.isConnected&&!previousCartFocus.hidden)previousCartFocus.focus({preventScroll:true});
  previousCartFocus=null;
}
function openCartSheet(trigger){
  const sheet=el('cart');
  if(!mobileLayout.matches){sheet.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});return;}
  if(sheet.classList.contains('open'))return;
  previousCartFocus=trigger;cartScrollY=window.scrollY;
  document.body.style.setProperty('--cart-scroll-y',(-cartScrollY)+'px');
  document.body.classList.add('cart-sheet-open');
  sheet.classList.add('open');sheet.setAttribute('role','dialog');sheet.setAttribute('aria-modal','true');
  el('cartBackdrop').hidden=false;el('cartToggle').setAttribute('aria-expanded','true');
  el('closeCart').focus({preventScroll:true});
}
el('cartToggle').onclick=()=>openCartSheet(el('cartToggle'));
el('mobileCart').onclick=()=>openCartSheet(el('mobileCart'));
el('closeCart').onclick=()=>closeCartSheet();
el('cartBackdrop').onclick=()=>closeCartSheet();
mobileLayout.addEventListener?.('change',()=>closeCartSheet(false));
document.addEventListener('keydown',e=>{
  if(!mobileLayout.matches||!el('cart').classList.contains('open')||el('modal').open)return;
  if(e.key==='Escape'){e.preventDefault();closeCartSheet();return;}
  if(e.key==='Tab'){
    const controls=[...el('cart').querySelectorAll('button:not(:disabled),a[href],input:not(:disabled)')].filter(n=>n.getClientRects().length);
    if(!controls.length)return;
    const first=controls[0],last=controls[controls.length-1],active=document.activeElement;
    if(!el('cart').contains(active)||(e.shiftKey&&active===first)||(!e.shiftKey&&active===last)){e.preventDefault();(e.shiftKey?last:first).focus();}
  }
});
el('modalClose').onclick=()=>el('modal').close();
el('checkout').onclick=()=>{closeCartSheet(false);checkout();};
el('cartNote').textContent = LIVE ? 'Afhalen · betalen via iDEAL' : 'Demo · Er wordt nog geen echte bestelling geplaatst.';

// Hide an unavailable photo gracefully instead of displaying a broken image.
document.addEventListener('error', e => {
  const img = e.target;
  if (!(img instanceof HTMLImageElement)) return;
  const media = img.closest('.product-media,.modal-photo');
  if (!media) return;
  if (media.classList.contains('photo-duo') && media.querySelectorAll('img').length > 1) { img.remove(); media.classList.remove('photo-duo'); return; }
  const product = media.closest('.product');
  if (product) { product.classList.remove('has-photo'); product.classList.add('no-photo'); }
  media.remove();
}, true);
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
