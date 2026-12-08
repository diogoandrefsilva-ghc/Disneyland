-- =====================================================================
-- O plano inicial (proposta de 08/12/2026, para editar na app).
-- Só insere se o plano estiver VAZIO — correr outra vez não duplica nada.
--
-- Meia pensão (3 noites): pequeno-almoço no hotel de sexta a domingo e uma
-- refeição por dia, já marcadas — e é à volta delas que o plano se desenha:
--   qui 10  19:00  jantar  Agrabah Café            (Disneyland Park, Adventureland)
--   sex 11  19:00  jantar  Captain Jack's          (Disneyland Park, Adventureland)
--   sáb 12  12:30  almoço  Bistrot Chez Rémy       (Adventure World, ao lado do Ratatouille)
-- Por isso: quinta e sexta no Disneyland Park (princesas, castelo), sábado
-- no Adventure World (Frozen). Na sexta o parque fecha às 21h e o Tales of
-- Magic (à hora do fecho) é logo a seguir ao jantar; a Árvore de Natal (19:25) só cabe no sábado.
-- Revisto a 08/12 com os planos do Diogo e da Margarida: sem pausas no hotel;
-- Frozen duas vezes (sexta à tarde e sábado, mais o Frozen Ever After em Extra
-- Magic no domingo); o desfile no sábado (o dia com melhor previsão); na
-- quinta, que chove, o Let's Sing Christmas! (Videopolis) e o PhilharMagic
-- (sessões de meia em meia hora: 16:30).
--
-- Horários dos parques (api.themeparks.wiki, lidos a 08/12/2026):
--   qui 10/12  Disneyland Park 9–22 · Adventure World 9–22 · Extra Magic 8–9
--   sex 11/12  Disneyland Park 9–21 · Adventure World 9–21 · Extra Magic 8–9
--   sáb 12/12  Disneyland Park 9–22 · Adventure World 9–22 · Extra Magic 8–9
--   dom 13/12  Disneyland Park 9–22 · Adventure World 9–22 · Extra Magic 8–9
-- `lat`/`lng`: o sítio no mapa dos itens sem atração ligada (Main Street, o
-- castelo, o World of Frozen). As atrações e os restaurantes vêm da API e o
-- hotel da app (HOTEL_POS); ver "MAPA DO PLANO" no app.js.
-- As horas dos espetáculos são as de 08/12; a app mostra as oficiais de cada
-- dia ao lado e a vigia avisa se não baterem.
-- =====================================================================
DO $$
BEGIN
IF EXISTS (SELECT 1 FROM disney.plano) THEN RETURN; END IF;

INSERT INTO disney.plano (dia, hora, fim, fuso, titulo, tipo, parque, entidade_id, nota, lembrar_min, ordem, lat, lng) VALUES
-- ── Quinta, 10 — chegada · Disneyland Park · jantar no Agrabah ─────────
('2026-12-10','05:30',NULL,'Europe/Lisbon','Chegar ao aeroporto de Lisboa','transporte','aeroporto',NULL,NULL,NULL,1,NULL,NULL),
('2026-12-10','07:15',NULL,'Europe/Lisbon','Fecho do check-in · TP432','voo','aeroporto',NULL,NULL,NULL,2,NULL,NULL),
('2026-12-10','08:15',NULL,'Europe/Lisbon','Voo TP432 Lisboa → Paris Orly','voo','aeroporto',NULL,'Chega às 11:45, hora de Paris.',NULL,3,NULL,NULL),
('2026-12-10','11:45',NULL,'Europe/Paris','Chegada a Paris Orly','voo','aeroporto',NULL,'A partir daqui, tudo em hora de Paris.',NULL,4,NULL,NULL),
('2026-12-10','12:30',NULL,'Europe/Paris','Orly → Disneyland','transporte',NULL,NULL,'Magical Shuttle (~1h) ou táxi/Uber (~70–100 €).',NULL,5,NULL,NULL),
('2026-12-10','13:45',NULL,'Europe/Paris','Hotel Cheyenne · check-in','hotel','hotel',NULL,'Quarto pronto às 15h: se ainda não estiver, deixar as malas e seguir.',NULL,6,NULL,NULL),
('2026-12-10','14:15',NULL,'Europe/Paris','Almoço leve','refeicao',NULL,NULL,'Fora da meia pensão.',NULL,7,NULL,NULL),
('2026-12-10','15:00',NULL,'Europe/Paris','Disneyland Park · Main Street de Natal 🎄','passeio','dlp',NULL,'Fotografias no castelo.',NULL,8,48.87180,2.77810),
('2026-12-10','15:45',NULL,'Europe/Paris','Let''s Sing Christmas! 🎄','espetaculo','dlp','00e5085b-f054-4d69-ade7-b38aa0fd1baa','No Videopolis (Discoveryland), coberto.',15,9,NULL,NULL),
('2026-12-10','16:30',NULL,'Europe/Paris','Mickey''s PhilharMagic','atracao','dlp','a970c245-4924-48bd-bced-efc14850b116','Interior (Discoveryland).',NULL,10,NULL,NULL),
('2026-12-10','17:05',NULL,'Europe/Paris','"it''s a small world"','atracao','dlp','ce87a0fe-c644-475e-abb6-9727e05cebff','Interior — boa se chover.',NULL,11,NULL,NULL),
('2026-12-10','17:45',NULL,'Europe/Paris','Dumbo + Le Carrousel de Lancelot','atracao','dlp','46406e4a-4a02-4d30-89bc-ef1ed63c1ff9','Exteriores: só se não chover.',NULL,12,NULL,NULL),
('2026-12-10','18:20',NULL,'Europe/Paris','Castelo iluminado 🏰 e ir para Adventureland','passeio','dlp',NULL,'O Agrabah Café é em Adventureland, a 5 min do castelo.',NULL,13,48.87265,2.77670),
('2026-12-10','19:00',NULL,'Europe/Paris','Jantar no Agrabah Café','refeicao','dlp','3a91b818-cb5f-4900-b93e-c67e25f5956d','✅ Reservado para 3 · meia pensão · buffet.',30,14,NULL,NULL),
('2026-12-10','20:30',NULL,'Europe/Paris','Main Street iluminada e regresso ao hotel','passeio','dlp',NULL,'Tales of Magic: sexta às 21h (hoje às 22h, só se ela aguentar).',NULL,15,48.87150,2.77850),

-- ── Sexta, 11 — Disneyland Park (princesas) · jantar no Captain Jack's ─
('2026-12-11','07:15',NULL,'Europe/Paris','Pequeno-almoço no hotel','refeicao','hotel',NULL,NULL,NULL,1,NULL,NULL),
('2026-12-11','07:40',NULL,'Europe/Paris','Sair para o parque','transporte','hotel',NULL,NULL,10,2,NULL,NULL),
('2026-12-11','08:00',NULL,'Europe/Paris','Peter Pan''s Flight — logo à abertura','atracao','dlp','7c5b2c2d-1082-4e5c-b155-dc492db16e6e','Em Extra Magic Time a fila é mais curta.',NULL,3,NULL,NULL),
('2026-12-11','08:30',NULL,'Europe/Paris','Mad Hatter''s Tea Cups','atracao','dlp','bcc5567f-f00b-4a7d-8ee6-526cc8d3d5de',NULL,NULL,4,NULL,NULL),
('2026-12-11','09:40',NULL,'Europe/Paris','📲 Reservar Princess Pavilion (princesas)','reserva','dlp','14924bd7-ffbf-47ee-a96e-2d5bd3fb5f25','Na app oficial, já dentro do parque. A 8/12 estava fechado: confirmar.',5,5,NULL,NULL),
('2026-12-11','10:00',NULL,'Europe/Paris','Galeria da Bela Adormecida (castelo) + Dragão','atracao','dlp','38bafc85-cb48-488e-aa68-3e2d01ae6a10','O dragão pode assustar um bocadinho.',NULL,6,NULL,NULL),
('2026-12-11','10:40',NULL,'Europe/Paris','Let''s Save Christmas with Minnie and Mrs. Claus','espetaculo','dlp','b2a96c09-dfd1-4f67-a923-f138535e3687',NULL,10,7,NULL,NULL),
('2026-12-11','11:30',NULL,'Europe/Paris','Le Pays des Contes de Fées + Casey Jr.','atracao','dlp','9056906c-0030-4951-be5e-44ac1f273491',NULL,NULL,8,NULL,NULL),
('2026-12-11','12:15',NULL,'Europe/Paris','Almoço','refeicao','dlp',NULL,'Fora da meia pensão. Sugestão: Pizzeria Bella Notte.',NULL,9,NULL,NULL),
('2026-12-11','13:15',NULL,'Europe/Paris','Disney Princess Holiday Season Celebration 👑🎄','espetaculo','dlp','000d0808-5322-4e37-81b4-1ede6118007e',NULL,15,10,NULL,NULL),
('2026-12-11','13:55',NULL,'Europe/Paris','📲 Tentar Rencontre Royale (Anna & Elsa)','reserva','daw','9d20895f-b80c-48c1-8e74-0e153b762b37','Na app oficial (vagas ~14:00). Se não der, nova tentativa amanhã às 9:40.',5,11,NULL,NULL),
('2026-12-11','14:25',NULL,'Europe/Paris','Princess Aurora''s Magical Wishes','espetaculo','dlp','c33ca364-5b9b-45f9-813e-8d0f820fdd18',NULL,10,12,NULL,NULL),
('2026-12-11','15:00',NULL,'Europe/Paris','Conhecer o Pai Natal 🎅','personagem','dlp','6ae88707-01d8-4edc-a214-79dd0ddfe04a','Ver na app oficial onde e quando.',NULL,13,NULL,NULL),
('2026-12-11','15:45',NULL,'Europe/Paris','World of Frozen — 1.ª ida ❄️','passeio','daw',NULL,'~20 min a pé desde Fantasyland.',10,14,48.86455,2.77410),
('2026-12-11','16:25',NULL,'Europe/Paris','Ring in the Season with Elsa and Anna 🎄❄️','espetaculo','daw','fd48752c-80dc-4993-aff2-3d6ea33593e4','Sessão indicativa (16:25 ou 17:10).',15,15,NULL,NULL),
('2026-12-11','16:45',NULL,'Europe/Paris','The Arendelle Carollers (coro de Natal)','espetaculo','daw','fac316ef-3349-452c-b69e-775d8cb90d42',NULL,NULL,16,NULL,NULL),
('2026-12-11','17:10',NULL,'Europe/Paris','Frozen Ever After ❄️ (se a fila deixar)','atracao','daw','630e2675-f9fc-4984-ba83-03daf5fc89ed','Só com fila curta; senão, Arendelle iluminada.',NULL,17,NULL,NULL),
('2026-12-11','18:20',NULL,'Europe/Paris','Voltar ao Disneyland Park para o jantar','transporte','dlp',NULL,'~25 min a pé até Adventureland.',10,18,NULL,NULL),
('2026-12-11','19:00',NULL,'Europe/Paris','Jantar no Captain Jack''s','refeicao','dlp','8598d1c9-9693-4b10-a7a8-50077ba62a3f','✅ Reservado para 3 · meia pensão · no edifício dos Piratas.',30,19,NULL,NULL),
('2026-12-11','21:00',NULL,'Europe/Paris','Disney Tales of Magic (castelo) ✨','espetaculo','dlp','7d0660a9-cc08-45c0-9ab7-2699f5369771','Guardar lugar por volta das 20:40 (5 min do jantar).',20,20,NULL,NULL),

-- ── Sábado, 12 — Disney Adventure World (Frozen) · almoço no Chez Rémy ─
('2026-12-12','07:15',NULL,'Europe/Paris','Pequeno-almoço no hotel','refeicao','hotel',NULL,NULL,NULL,1,NULL,NULL),
('2026-12-12','07:40',NULL,'Europe/Paris','Sair para o parque','transporte','hotel',NULL,NULL,10,2,NULL,NULL),
('2026-12-12','08:00',NULL,'Europe/Paris','Frozen Ever After ❄️ — logo à abertura!','atracao','daw','630e2675-f9fc-4984-ba83-03daf5fc89ed','Em Extra Magic Time a fila é mais curta (e sábado vai estar cheio).',NULL,3,NULL,NULL),
('2026-12-12','08:45',NULL,'Europe/Paris','Raiponce Tangled Spin','atracao','daw','25556e4e-aa6c-41ff-b196-29967362345e',NULL,NULL,4,NULL,NULL),
('2026-12-12','09:40',NULL,'Europe/Paris','📲 Reservar Rencontre Royale (Anna & Elsa)','reserva','daw','9d20895f-b80c-48c1-8e74-0e153b762b37','Se ontem não deu. Vagas ~9:45 e ~14:00, esgotam em minutos.',5,5,NULL,NULL),
('2026-12-12','10:00',NULL,'Europe/Paris','Disney Princess Cavalcade 👑','espetaculo','daw','943860c5-c931-4212-a387-9e5cd139179d',NULL,10,6,NULL,NULL),
('2026-12-12','10:30',NULL,'Europe/Paris','Les Tapis Volants + Slinky Dog Zigzag Spin','atracao','daw','8e229723-51c1-4668-b956-5bc45305acd9',NULL,NULL,7,NULL,NULL),
('2026-12-12','11:30',NULL,'Europe/Paris','Ratatouille','atracao','daw','73e1c590-ef8f-496c-bf6c-d7e7fde0c7df','Interior, e mesmo ao lado do almoço.',NULL,8,NULL,NULL),
('2026-12-12','12:30',NULL,'Europe/Paris','Almoço no Bistrot Chez Rémy','refeicao','daw','6528b0e3-0e49-44f8-a2ca-b135a4d267a4','✅ Reservado para 3 · meia pensão · ao lado do Ratatouille.',30,9,NULL,NULL),
('2026-12-12','14:05',NULL,'Europe/Paris','Mickey and the Magician','espetaculo','daw','0f5cce1d-69ed-4fad-9505-a1914dd150cb','Interior.',10,10,NULL,NULL),
('2026-12-12','15:55',NULL,'Europe/Paris','Desfile de Natal · Mickey''s Dazzling Christmas Parade!','espetaculo','dlp','33abfdae-8cbc-4d10-bde7-5a72d3ba3e12','Main Street fica a 5 min do Adventure World. Guardar lugar 20–30 min antes.',30,11,NULL,NULL),
('2026-12-12','16:40',NULL,'Europe/Paris','World of Frozen ao anoitecer (luzes) ✨','passeio','daw',NULL,'O sol põe-se às 16:51. ~15 min a pé desde Main Street.',NULL,12,48.86455,2.77410),
('2026-12-12','17:10',NULL,'Europe/Paris','Ring in the Season with Elsa and Anna 🎄❄️','espetaculo','daw','fd48752c-80dc-4993-aff2-3d6ea33593e4',NULL,15,13,NULL,NULL),
('2026-12-12','17:35',NULL,'Europe/Paris','The Arendelle Carollers (coro de Natal)','espetaculo','daw','fac316ef-3349-452c-b69e-775d8cb90d42',NULL,NULL,14,NULL,NULL),
('2026-12-12','18:15',NULL,'Europe/Paris','Jantar','refeicao','daw',NULL,'Fora da meia pensão. Sugestão: Stark Factory.',NULL,15,NULL,NULL),
('2026-12-12','19:25',NULL,'Europe/Paris','Acender da Árvore de Natal ✨','espetaculo','dlp','f536a088-893e-46a4-be13-8a7e80fd4c29','Na Town Square, a 5 min do Adventure World. Só dá hoje.',15,16,NULL,NULL),
('2026-12-12','21:50',NULL,'Europe/Paris','Disney Cascade of Lights (no lago) — opcional','espetaculo','daw','2c51b641-2398-4833-8e1a-346fd7fe09db','Ao fecho. Se ela já estiver a dormir, fica para outra viagem 😴',NULL,17,NULL,NULL),

-- ── Domingo, 13 — última manhã e regresso ───────────────────────────────
('2026-12-13','07:00',NULL,'Europe/Paris','Pequeno-almoço no hotel','refeicao','hotel',NULL,NULL,NULL,1,NULL,NULL),
('2026-12-13','07:30',NULL,'Europe/Paris','Malas feitas + check-out','hotel','hotel',NULL,'Malas na receção. Check-out até às 11:00.',NULL,2,NULL,NULL),
('2026-12-13','08:00',NULL,'Europe/Paris','Frozen Ever After outra vez ❄️ (Extra Magic Time)','atracao','daw','630e2675-f9fc-4984-ba83-03daf5fc89ed',NULL,NULL,3,NULL,NULL),
('2026-12-13','09:30',NULL,'Europe/Paris','Buzz Lightyear Laser Blast','atracao','dlp','03992704-698d-474b-a721-a5ac3498edb9','Interior.',NULL,4,NULL,NULL),
('2026-12-13','10:15',NULL,'Europe/Paris','Pirates of the Caribbean (opcional)','atracao','dlp','0d822af0-bf02-47a7-bc29-672d2fa4f7ab','Escuro, pequenas descidas.',NULL,5,NULL,NULL),
('2026-12-13','11:00',NULL,'Europe/Paris','Últimas voltas + lojas','passeio',NULL,NULL,'Main Street e Disney Village.',NULL,6,48.87180,2.77810),
('2026-12-13','12:00',NULL,'Europe/Paris','Almoço','refeicao',NULL,NULL,'Fora da meia pensão. Sugestão: Earl of Sandwich (Disney Village).',NULL,7,NULL,NULL),
('2026-12-13','13:15',NULL,'Europe/Paris','Buscar as malas ao hotel','hotel','hotel',NULL,NULL,15,8,NULL,NULL),
('2026-12-13','13:45',NULL,'Europe/Paris','Disneyland → Orly (~1h)','transporte',NULL,NULL,'Contar com trânsito.',15,9,NULL,NULL),
('2026-12-13','16:55',NULL,'Europe/Paris','Fecho do check-in · TP437','voo','aeroporto',NULL,NULL,NULL,10,NULL,NULL),
('2026-12-13','17:40',NULL,'Europe/Paris','Voo TP437 Paris Orly → Lisboa','voo','aeroporto',NULL,'Chega às 19:15, hora de Lisboa.',NULL,11,NULL,NULL);
END;
$$;
