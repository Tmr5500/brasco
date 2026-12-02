# Brasco – Peri Peri BBQ

Website met online afhaalbestellingen voor Brasco Kraaiennest.

- **Website** (`index.html`, `app.js`, `style.css`): menu, winkelmand en bestellen. Het menu komt uit de database.
- **Betalen**: via [Mollie](https://www.mollie.com) (iDEAL, kaart, enz.).
- **Bedankpagina** (`bedankt.html`): toont het bestelnummer en of de betaling gelukt is.
- **Beheer** (`admin.html`): bestellingen live binnen zien (met geluid), status bijwerken, menu en prijzen aanpassen.
- **Backend**: [Supabase](https://supabase.com) — database (`supabase/migrations`), winkelmenu (`supabase/seed.sql`) en drie edge functions (`supabase/functions`):
  - `create-order` – controleert de bestelling, rekent de prijzen uit de database en start de Mollie-betaling
  - `mollie-webhook` – Mollie meldt hier of er betaald is
  - `order-status` – status voor de bedankpagina

Zolang `config.js` leeg is, werkt de site als demo zonder echte bestellingen.

## Zo zet je het live

Je hebt nodig: een Supabase-account (gratis), een Mollie-account en de [Supabase CLI](https://supabase.com/docs/guides/cli).

1. **Project maken** – maak op supabase.com een nieuw project aan.
2. **Database klaarzetten** – open in Supabase de *SQL Editor*, plak de inhoud van
   `supabase/migrations/20261202000000_init.sql` en klik *Run*. Doe daarna hetzelfde met `supabase/seed.sql` (winkelmenu; alleen op een lege menutabel).
3. **Mollie-sleutel** – kopieer in het Mollie-dashboard bij *Developers → API keys* de **test**-sleutel (`test_…`).
4. **Functies installeren** – in deze map:
   ```
   supabase login
   supabase link --project-ref <jouw-project-ref>
   supabase secrets set MOLLIE_API_KEY=test_xxx SITE_URL=https://jouw-website.nl
   supabase functions deploy create-order
   supabase functions deploy mollie-webhook
   supabase functions deploy order-status
   ```
   `SITE_URL` is het adres waar de website staat (zonder `/` aan het eind). Optioneel: `ALLOWED_ORIGIN=https://jouw-website.nl` zodat alleen jouw site bestellingen kan starten.
5. **Website koppelen** – vul in `config.js` de *Project URL* en de *anon/publishable key* in (Supabase → *Project Settings → API*).
6. **Beheerder maken** – maak in Supabase bij *Authentication → Users* een gebruiker met e-mail en wachtwoord. Voer dan in de SQL Editor uit:
   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'jouw@email.nl';
   ```
   Zet bij *Authentication → Providers → Email* "Allow new users to sign up" uit, zodat niemand zelf een account kan maken.
7. **Testen** – plaats een bestelling op de site, kies bij Mollie (testmodus) "Paid", en kijk of hij binnenkomt op `admin.html`.
8. **Live gaan** – vervang de testsleutel door de live-sleutel (`live_…`) met `supabase secrets set MOLLIE_API_KEY=live_xxx`.

> Let op: de Mollie-webhook werkt alleen als de website en Supabase online staan. Lokaal testen gaat wel: de bedankpagina vraagt de status dan zelf op bij Mollie.

## Goed om te weten

- Prijzen in de browser zijn alleen voor de weergave: `create-order` rekent altijd met de prijzen uit de database.
- Geannuleerde bestellingen worden niet automatisch terugbetaald; doe dat in het Mollie-dashboard.
- Ophaaltijden zijn nu "zo snel mogelijk" of een tijdvak in de komende 3 uur. Openingstijden worden nog niet gecontroleerd.

## Menuschermen
De website bevat de 30 geprijsde gerechten uit de vier aangeleverde borden. Sides en sauzen worden per maaltijd gekozen. De borden geven geen aantal sauzen bij Family en Mega Platter: daar is geen verplichte sauskeuze toegevoegd. Toppings zijn voorlopig vrije tekst; de exacte toppinglijst ontbreekt. Er zijn geen losse sausprijzen of drankprijzen aangeleverd. De actuele serverfunctie `create-order` moet vóór livegang opnieuw worden uitgerold; een bestaande database met demo-items moet eerst bewust worden bijgewerkt via beheer.

## Openingstijden
Vul in config.js openingHours per dag in met tijdvakken zoals [["12:00","21:00"]]; [] betekent gesloten, null betekent onbekend. specialHours kan per ISO-datum een afwijkend rooster bevatten. De indicator gebruikt Europe/Amsterdam en houdt rekening met tijdvakken over middernacht. Zonder bevestigde uren toont hij geen open/gesloten-claim. Dit is een weergave van het rooster, geen live personeelsstatus; de betaalserver handhaaft openingstijden nog niet.
