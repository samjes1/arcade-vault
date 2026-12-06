-- SPEC 08: la entrada mock `caida` pasa a ser el juego real `tetrominos`.
-- delete + insert: scores.game_id no tiene on update cascade y sort_order es único.
delete from public.games where id = 'caida';

insert into public.games (id, title, short, long, cat, cover, color, sort_order) values
  ('tetrominos', 'TETROMINÓS', 'Encaja las piezas antes de que el techo te aplaste.',
   'Piezas geométricas descienden desde la oscuridad. Rótalas, encástralas y limpia líneas para sobrevivir. La velocidad aumenta sin piedad cada 10 líneas.',
   'PUZZLE', 'cover-tetro', 'magenta', 2);
