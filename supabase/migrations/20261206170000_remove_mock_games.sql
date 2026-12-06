-- Catálogo solo con juegos con engine real (tetrominos, asteroids).
delete from public.games where id not in ('tetrominos', 'asteroids');
update public.games set sort_order = 1 where id = 'tetrominos';
update public.games set sort_order = 2 where id = 'asteroids';
