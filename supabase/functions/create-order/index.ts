// Maakt een bestelling aan en start een Mollie-betaling.
// De prijzen komen altijd uit de database, nooit uit de browser.
import { adminClient, corsHeaders, env, FLAVOURS, json, mollie } from "../_shared/common.ts";

type CartLine = { id: string; flavour?: string; qty: number; sides?: string[]; sauces?: string[]; extraMeat?: boolean; toppings?: string };
type Customer = { name: string; phone: string; email?: string; pickupTime: string; note?: string };

const PICKUP = /^(asap|([01]\d|2[0-3]):[0-5]\d)$/;
const PHONE = /^[+0-9 ()-]{6,20}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  let body: { items?: CartLine[]; customer?: Customer };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Ongeldige aanvraag." }, 400);
  }

  // --- klantgegevens controleren ------------------------------------------
  const c = body.customer ?? ({} as Customer);
  const customer = {
    name: clean(c.name, 80),
    phone: clean(c.phone, 20),
    email: clean(c.email, 120),
    pickupTime: clean(c.pickupTime, 5),
    note: clean(c.note, 300),
  };
  if (!customer.name) return json({ error: "Vul je naam in." }, 400);
  if (!PHONE.test(customer.phone)) return json({ error: "Vul een geldig telefoonnummer in." }, 400);
  if (customer.email && !EMAIL.test(customer.email)) return json({ error: "Vul een geldig e-mailadres in." }, 400);
  if (!PICKUP.test(customer.pickupTime)) return json({ error: "Kies een ophaaltijd." }, 400);

  // --- winkelmand controleren ---------------------------------------------
  const lines = Array.isArray(body.items) ? body.items.slice(0, 50) : [];
  if (!lines.length) return json({ error: "Je winkelmandje is leeg." }, 400);

  const db = adminClient();
  const ids = [...new Set(lines.map((l) => String(l.id)))];
  const { data: menu, error: menuError } = await db
    .from("menu_items")
    .select("id, name, category, price_cents, has_flavours, available")
    .in("id", ids);
  if (menuError) return json({ error: "Menu kon niet worden geladen." }, 500);

  const byId = new Map(menu.map((m) => [m.id, m]));
  const orderLines = [];
  const specs = [{"name":"Kippen bout","category":"Meal Deals","side_count":1,"sauce_count":2},{"name":"Halve kip","category":"Meal Deals","side_count":1,"sauce_count":2},{"name":"Filet strips","category":"Meal Deals","side_count":1,"sauce_count":2},{"name":"Wings","category":"Meal Deals","side_count":1,"sauce_count":2},{"name":"BBQ spare ribs","category":"Meal Deals","side_count":1,"sauce_count":2},{"name":"Ribs ‘n Sausage","category":"Meal Deals","side_count":1,"sauce_count":2},{"name":"Hele kip","category":"Sharing Platters","side_count":2,"sauce_count":6},{"name":"Mix platter","category":"Sharing Platters","side_count":2,"sauce_count":6},{"name":"Wings platter","category":"Sharing Platters","side_count":2,"sauce_count":6},{"name":"Family platter","category":"Sharing Platters","side_count":2,"sauce_count":0},{"name":"Mega platter","category":"Sharing Platters","side_count":2,"sauce_count":0},{"name":"BBQ special platter","category":"Sharing Platters","side_count":2,"sauce_count":6},{"name":"Kippenbout","category":"Losse porties","side_count":0,"sauce_count":0},{"name":"Hele kip","category":"Losse porties","side_count":0,"sauce_count":0},{"name":"Ribs","category":"Losse porties","side_count":0,"sauce_count":0},{"name":"BBQ worst","category":"Losse porties","side_count":0,"sauce_count":0},{"name":"Strips","category":"Losse porties","side_count":0,"sauce_count":0},{"name":"Wings","category":"Losse porties","side_count":0,"sauce_count":0},{"name":"Fries","category":"Sides","side_count":0,"sauce_count":0},{"name":"Peri fries","category":"Sides","side_count":0,"sauce_count":0},{"name":"Coleslaw","category":"Sides","side_count":0,"sauce_count":0},{"name":"BBQ mais","category":"Sides","side_count":0,"sauce_count":0},{"name":"Peri rice","category":"Sides","side_count":0,"sauce_count":0},{"name":"Krieltjes","category":"Sides","side_count":0,"sauce_count":0},{"name":"Pulled chicken","category":"Loaded Potatoes","side_count":0,"sauce_count":0},{"name":"Peri chicken","category":"Loaded Potatoes","side_count":0,"sauce_count":0},{"name":"Hete kip","category":"Loaded Potatoes","side_count":0,"sauce_count":0},{"name":"BBQ worst","category":"Loaded Potatoes","side_count":0,"sauce_count":0},{"name":"Vega","category":"Loaded Potatoes","side_count":0,"sauce_count":0},{"name":"Create your own","category":"Loaded Potatoes","side_count":0,"sauce_count":0}];
  const sidesAllowed = ["Fries","Peri rice","Peri fries","Coleslaw","Krieltjes","BBQ mais"];
  const saucesAllowed = ["Spicy mayo","Peri mayo","Garlic mayo","Hot chilli","Brasco saus","Honing mosterd","BBQ saus"];
  for (const line of lines) {
    const item = byId.get(String(line.id));
    const qty = Number(line.qty);
    if (!item || !item.available) return json({ error: "Een product is niet meer beschikbaar. Ververs de pagina." }, 409);
    if (!Number.isInteger(qty) || qty < 1 || qty > 50) return json({ error: "Ongeldig aantal." }, 400);
    const flavour = item.has_flavours ? String(line.flavour ?? "") : "";
    if (item.has_flavours && !FLAVOURS.includes(flavour)) return json({ error: "Kies een smaak." }, 400);
    const spec = specs.find(s=>s.name===item.name&&s.category===item.category);
    const potato = item.category === "Loaded Potatoes";
    const sides = Array.isArray(line.sides) ? line.sides : [];
    const sauces = Array.isArray(line.sauces) ? line.sauces : [];
    if(sides.length !== (spec?.side_count ?? 0) || sauces.length !== (potato ? 1 : (spec?.sauce_count ?? 0)) || sides.some(s=>!sidesAllowed.includes(s)) || sauces.some(s=>!saucesAllowed.includes(s))) return json({error:"Controleer de gekozen sides en sauzen."},400);
    if(line.extraMeat && !potato) return json({error:"Extra vlees is alleen beschikbaar bij loaded potatoes."},400);
    const extra = potato && line.extraMeat === true;
    const toppings = potato ? clean(line.toppings,160) : "";
    const details = [flavour, sides.length ? "Sides: "+sides.join(", ") : "", sauces.length ? "Sauzen: "+sauces.join(", ") : "", extra ? "Extra vlees" : "", toppings ? "Toppings: "+toppings : ""].filter(Boolean).join(" · ");
    orderLines.push({ menu_item_id: item.id, name: item.name, flavour:details, unit_price_cents: item.price_cents + (extra?350:0), qty });
  }
  const total = orderLines.reduce((sum, l) => sum + l.unit_price_cents * l.qty, 0);
  if (total <= 0) return json({ error: "Ongeldig totaalbedrag." }, 400);

  // --- bestelling opslaan -------------------------------------------------
  const { data: order, error: orderError } = await db
    .from("orders")
    .insert({
      customer_name: customer.name,
      phone: customer.phone,
      email: customer.email || null,
      pickup_time: customer.pickupTime,
      note: customer.note,
      total_cents: total,
    })
    .select("id, order_number")
    .single();
  if (orderError) return json({ error: "Bestelling kon niet worden opgeslagen." }, 500);

  const { error: linesError } = await db
    .from("order_items")
    .insert(orderLines.map((l) => ({ ...l, order_id: order.id })));
  if (linesError) {
    await db.from("orders").delete().eq("id", order.id);
    return json({ error: "Bestelling kon niet worden opgeslagen." }, 500);
  }

  // --- Mollie-betaling starten --------------------------------------------
  try {
    const siteUrl = env("SITE_URL").replace(/\/$/, "");
    const payment = await mollie("payments", {
      method: "POST",
      body: JSON.stringify({
        amount: { currency: "EUR", value: (total / 100).toFixed(2) },
        description: `Brasco bestelling #${order.order_number}`,
        redirectUrl: `${siteUrl}/bedankt.html?order=${order.id}`,
        webhookUrl: `${env("SUPABASE_URL")}/functions/v1/mollie-webhook`,
        metadata: { order_id: order.id },
        ...(customer.email ? { billingEmail: customer.email } : {}),
      }),
    });

    await db.from("orders").update({ mollie_payment_id: payment.id }).eq("id", order.id);
    return json({ orderId: order.id, orderNumber: order.order_number, checkoutUrl: payment._links.checkout.href });
  } catch (err) {
    console.error(err);
    await db.from("orders").update({ status: "failed" }).eq("id", order.id);
    return json({ error: "Betalen is nu niet mogelijk. Probeer het later opnieuw." }, 502);
  }
});
