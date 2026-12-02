// Status van één bestelling voor de bedankpagina. Het bestel-id is een
// willekeurige UUID uit de redirect-URL, dus alleen de klant kent het.
import { adminClient, corsHeaders, json, mollie, statusFromMollie } from "../_shared/common.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const id = new URL(req.url).searchParams.get("order") ?? "";
  if (!UUID.test(id)) return json({ error: "Onbekende bestelling." }, 400);

  const db = adminClient();
  const { data: order } = await db
    .from("orders")
    .select("id, order_number, status, total_cents, pickup_time, mollie_payment_id")
    .eq("id", id)
    .maybeSingle();
  if (!order) return json({ error: "Onbekende bestelling." }, 404);

  // Valt de webhook weg (bijv. bij testen), dan hier alsnog bij Mollie checken.
  if (order.status === "pending_payment" && order.mollie_payment_id) {
    try {
      const payment = await mollie(`payments/${order.mollie_payment_id}`);
      const next = statusFromMollie(payment.status);
      if (next) {
        await db.from("orders").update({ status: next }).eq("id", id).eq("status", "pending_payment");
        order.status = next;
      }
    } catch (err) {
      console.error(err);
    }
  }

  return json({
    orderNumber: order.order_number,
    status: order.status,
    totalCents: order.total_cents,
    pickupTime: order.pickup_time,
  });
});
