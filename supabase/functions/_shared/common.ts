import { createClient } from "npm:@supabase/supabase-js@2";

export const FLAVOURS = ["Lemon & Herb", "Mild", "Hot", "Xtra Hot", "Jerk"];

export const corsHeaders = {
  "Access-Control-Allow-Origin": Deno.env.get("ALLOWED_ORIGIN") ?? "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

export function env(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}

/** Supabase client with the service role: bypasses RLS, only use server-side. */
export function adminClient() {
  return createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false },
  });
}

export async function mollie(path: string, init: RequestInit = {}) {
  const res = await fetch(`https://api.mollie.com/v2/${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${env("MOLLIE_API_KEY")}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`Mollie ${res.status}: ${data?.detail ?? "unknown error"}`);
  return data;
}

/** Map a Mollie payment status to our order status (null = leave unchanged). */
export function statusFromMollie(mollieStatus: string): "paid" | "cancelled" | "failed" | null {
  switch (mollieStatus) {
    case "paid":
      return "paid";
    case "canceled":
      return "cancelled";
    case "expired":
    case "failed":
      return "failed";
    default:
      return null; // open, pending, authorized
  }
}
