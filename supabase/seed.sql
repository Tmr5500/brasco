-- Voorbeeldmenu (dezelfde demo-producten als de site). Pas prijzen en
-- gerechten daarna aan op de beheerpagina (admin.html).
insert into public.menu_items (name, category, price_cents, description, image, has_flavours, sort) values
  ('Half Chicken',  'Peri Peri',       895,  'Halve gegrilde kip met jouw favoriete smaak.', 'hero.webp', true,  10),
  ('Whole Chicken', 'Peri Peri',       1595, 'Hele gegrilde kip, om samen te delen.',        'hero.webp', true,  20),
  ('Chicken Wings', 'Peri Peri',       695,  'Gegrilde wings met peri peri marinade.',       '',          true,  30),
  ('BBQ Ribs',      'BBQ',             1295, 'Ribs met BBQ smaak.',                           '',          false, 40),
  ('BBQ Worst',     'BBQ',             495,  'Gegrilde BBQ worst.',                           '',          false, 50),
  ('Loaded Potato', 'Loaded Potatoes', 995,  'Gevulde aardappel met toppings.',               '',          false, 60),
  ('Family Meal',   'Meal Deals',      2995, 'Kip met bijgerechten om te delen.',             '',          false, 70),
  ('Peri Fries',    'Sides & Drinks',  350,  'Friet met peri peri kruiden.',                  '',          false, 80),
  ('Drankje',       'Sides & Drinks',  250,  'Een verfrissend drankje.',                      '',          false, 90);
