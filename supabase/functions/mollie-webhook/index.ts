// Mollie roept dit aan bij elke statuswijziging van een betaling.
// Mollie stuurt alleen het betaling-id mee; de status halen we zelf op bij Mollie,
// zodat niemand een bestelling op "betaald" kan zetten door deze URL aan te roepen.
import { adminClient, mollie, statusFromMollie } from "../_shared/common.ts";

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const form = await req.formData().catch(() => null);
  const paymentId = String(form?.get("id") ?? "");
  if (!/^tr_[A-Za-z0-9]+$/.test(paymentId)) return new Response("Bad request", { status: 400 });

  let payment;
  try {
    payment = await mollie(`payments/${paymentId}`);
  } catch (err) {
    console.error(err);
    return new Response("Mollie error", { status: 502 }); // Mollie probeert het later opnieuw
  }

  const next = statusFromMollie(payment.status);
  if (next) {
    const { error } = await adminClient()
      .from("orders")
      .update({ status: next })
      .eq("mollie_payment_id", paymentId)
      .in("status", ["pending_payment", "failed", "cancelled"]); // nooit een lopende bestelling terugzetten
    if (error) {
      console.error(error);
      return new Response("Database error", { status: 500 });
    }
  }

  return new Response("ok");
});
