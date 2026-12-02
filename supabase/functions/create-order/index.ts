// Maakt een bestelling aan en start een Mollie-betaling.
// De prijzen komen altijd uit de database, nooit uit de browser.
import { adminClient, corsHeaders, env, FLAVOURS, json, mollie } from "../_shared/common.ts";

type CartLine = { id: string; flavour?: string; qty: number };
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
    .select("id, name, price_cents, has_flavours, available")
    .in("id", ids);
  if (menuError) return json({ error: "Menu kon niet worden geladen." }, 500);

  const byId = new Map(menu.map((m) => [m.id, m]));
  const orderLines = [];
  for (const line of lines) {
    const item = byId.get(String(line.id));
    const qty = Number(line.qty);
    if (!item || !item.available) return json({ error: "Een product is niet meer beschikbaar. Ververs de pagina." }, 409);
    if (!Number.isInteger(qty) || qty < 1 || qty > 50) return json({ error: "Ongeldig aantal." }, 400);
    const flavour = item.has_flavours ? String(line.flavour ?? "") : "";
    if (item.has_flavours && !FLAVOURS.includes(flavour)) return json({ error: "Kies een smaak." }, 400);
    orderLines.push({ menu_item_id: item.id, name: item.name, flavour, unit_price_cents: item.price_cents, qty });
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
