-- SPEC 10: entrada nueva `serpentina` (juego real de serpiente en rejilla).
insert into public.games (id, title, short, long, cat, cover, color, sort_order) values
  ('serpentina', 'SERPENTINA', 'Crece sin morder tu propia cola.',
   'Una serpiente de luz recorre la grilla buscando núcleos magenta. Cada bocado la alarga y la hace más veloz. Un movimiento en falso y se devora a sí misma.',
   'ARCADE', 'cover-snake', 'green', 4);
