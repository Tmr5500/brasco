// Vul hier de gegevens van je Supabase-project in (Project Settings → API).
// De anon/publishable key is bedoeld voor de browser en mag openbaar zijn.
// Zolang deze velden leeg zijn draait de site als demo zonder echte bestellingen.
window.BRASCO_CONFIG = {
  supabaseUrl: "",      // bijv. "https://abcdefgh.supabase.co"
  supabaseAnonKey: "",  // de anon / publishable key
  // Vul per dag één of meer tijdvakken in (Amsterdamse tijd), of [] voor gesloten.
  // null betekent: nog niet bevestigd. Voorbeeld van formaat: [["12:00","21:00"]].
  openingHours: {"mon":[["12:00","20:00"]],"tue":[["12:00","20:00"]],"wed":[["12:00","20:00"]],"thu":[["12:00","20:00"]],"fri":[["12:00","20:00"]],"sat":[["12:00","20:00"]],"sun":[["12:00","20:00"]]},
  // Afwijkende dagen: "2026-12-25": [] voor gesloten, of eigen tijdvakken.
  specialHours: {},
};
