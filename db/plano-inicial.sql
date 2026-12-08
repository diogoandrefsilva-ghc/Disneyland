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
('2026-12-10','06:30',NULL,'Europe/Lisbon','Chegar ao aeroporto de Lisboa','transporte','aeroporto',NULL,'O check-in do TP432 fecha às 07:15.',NULL,1,NULL,NULL),
('2026-12-10','07:15',NULL,'Europe/Lisbon','Fecho do check-in · TP432','voo','aeroporto',NULL,NULL,NULL,2,NULL,NULL),
('2026-12-10','08:15',NULL,'Europe/Lisbon','Voo TP432 Lisboa → Paris Orly','voo','aeroporto',NULL,'Chega às 11:45, hora de Paris (+1h). 2h30 de voo.',NULL,3,NULL,NULL),
('2026-12-10','11:45',NULL,'Europe/Paris','Chegada a Paris Orly','voo','aeroporto',NULL,'A partir daqui, tudo em hora de Paris.',NULL,4,NULL,NULL),
('2026-12-10','12:30',NULL,'Europe/Paris','Orly → Disneyland','transporte',NULL,NULL,'Magical Shuttle (~1h, deixa nos hotéis Disney) ou táxi/Uber (~70–100 €).',NULL,5,NULL,NULL),
('2026-12-10','13:45',NULL,'Europe/Paris','Hotel Cheyenne · check-in','hotel','hotel',NULL,'Quartos prontos a partir das 15h: se não estiver pronto, deixar as malas e ir para o parque. 15–20 min a pé até aos parques, ou o autocarro gratuito.',NULL,6,NULL,NULL),
('2026-12-10','14:15',NULL,'Europe/Paris','Almoço leve','refeicao',NULL,NULL,'Fora da meia pensão (a refeição de hoje é o jantar). Ex.: Disney Village, a caminho do parque.',NULL,7,NULL,NULL),
('2026-12-10','15:00',NULL,'Europe/Paris','Disneyland Park · Main Street de Natal 🎄','passeio','dlp',NULL,NULL,NULL,8,48.87180,2.77810),
('2026-12-10','15:55',NULL,'Europe/Paris','Desfile de Natal · Mickey''s Dazzling Christmas Parade!','espetaculo','dlp','33abfdae-8cbc-4d10-bde7-5a72d3ba3e12','Guardar lugar 20–30 min antes. Costuma haver 2.ª passagem ao fim da tarde (por volta das 17:45).',20,9,NULL,NULL),
('2026-12-10','16:40',NULL,'Europe/Paris','"it''s a small world"','atracao','dlp','ce87a0fe-c644-475e-abb6-9727e05cebff','Interior — boa se chover.',NULL,10,NULL,NULL),
('2026-12-10','17:20',NULL,'Europe/Paris','Dumbo + Le Carrousel de Lancelot','atracao','dlp','46406e4a-4a02-4d30-89bc-ef1ed63c1ff9',NULL,NULL,11,NULL,NULL),
('2026-12-10','18:15',NULL,'Europe/Paris','Castelo iluminado 🏰 e ir para Adventureland','passeio','dlp',NULL,'O Agrabah Café é em Adventureland, a 5 min do castelo.',NULL,12,48.87265,2.77670),
('2026-12-10','19:00',NULL,'Europe/Paris','Jantar no Agrabah Café','refeicao','dlp','3a91b818-cb5f-4900-b93e-c67e25f5956d','✅ Reservado para 3 · incluído na meia pensão. Buffet, em Adventureland.',30,13,NULL,NULL),
('2026-12-10','20:30',NULL,'Europe/Paris','Main Street iluminada e regresso ao hotel','passeio','dlp',NULL,'O Disney Tales of Magic hoje é só às 22:00: fica para sexta, que o parque fecha às 21h.',NULL,14,48.87150,2.77850),

-- ── Sexta, 11 — Disneyland Park (princesas) · jantar no Captain Jack's ─
('2026-12-11','07:15',NULL,'Europe/Paris','Pequeno-almoço no hotel','refeicao','hotel',NULL,'Incluído na meia pensão.',NULL,1,NULL,NULL),
('2026-12-11','07:40',NULL,'Europe/Paris','Sair para o parque','transporte','hotel',NULL,'Extra Magic Time às 8:00 (hóspedes Disney).',10,2,NULL,NULL),
('2026-12-11','08:00',NULL,'Europe/Paris','Peter Pan''s Flight — logo à abertura','atracao','dlp','7c5b2c2d-1082-4e5c-b155-dc492db16e6e','Das filas mais longas do parque: em Extra Magic Time é quando é mais curta.',NULL,3,NULL,NULL),
('2026-12-11','08:30',NULL,'Europe/Paris','Mad Hatter''s Tea Cups','atracao','dlp','bcc5567f-f00b-4a7d-8ee6-526cc8d3d5de',NULL,NULL,4,NULL,NULL),
('2026-12-11','09:40',NULL,'Europe/Paris','📲 Reservar Princess Pavilion (princesas)','reserva','dlp','14924bd7-ffbf-47ee-a96e-2d5bd3fb5f25','Fila virtual na app Disneyland Paris, só dentro do parque. Atenção: a 8/12 aparecia fechado e sem sessões — confirmar na app; se não houver, apagar.',5,5,NULL,NULL),
('2026-12-11','10:00',NULL,'Europe/Paris','Galeria da Bela Adormecida (castelo) + Dragão','atracao','dlp','38bafc85-cb48-488e-aa68-3e2d01ae6a10','O dragão por baixo do castelo pode assustar um bocadinho.',NULL,6,NULL,NULL),
('2026-12-11','10:40',NULL,'Europe/Paris','Let''s Save Christmas with Minnie and Mrs. Claus','espetaculo','dlp','b2a96c09-dfd1-4f67-a923-f138535e3687','Costuma haver também às 11:20, 14:00 e 14:45.',10,7,NULL,NULL),
('2026-12-11','11:30',NULL,'Europe/Paris','Le Pays des Contes de Fées + Casey Jr.','atracao','dlp','9056906c-0030-4951-be5e-44ac1f273491',NULL,NULL,8,NULL,NULL),
('2026-12-11','12:15',NULL,'Europe/Paris','Almoço','refeicao','dlp',NULL,'Fora da meia pensão (a refeição de hoje é o jantar no Captain Jack''s): algo rápido.',NULL,9,NULL,NULL),
('2026-12-11','13:15',NULL,'Europe/Paris','Disney Princess Holiday Season Celebration 👑🎄','espetaculo','dlp','000d0808-5322-4e37-81b4-1ede6118007e',NULL,15,10,NULL,NULL),
('2026-12-11','14:25',NULL,'Europe/Paris','Princess Aurora''s Magical Wishes','espetaculo','dlp','c33ca364-5b9b-45f9-813e-8d0f820fdd18',NULL,10,11,NULL,NULL),
('2026-12-11','15:00',NULL,'Europe/Paris','Conhecer o Pai Natal 🎅','personagem','dlp','6ae88707-01d8-4edc-a214-79dd0ddfe04a','Ver na app oficial onde e quando.',NULL,12,NULL,NULL),
('2026-12-11','15:45',NULL,'Europe/Paris','Pausa / sesta no hotel (opcional)','pausa','hotel',NULL,'Para ela aguentar o jantar e o espetáculo do castelo.',NULL,13,NULL,NULL),
('2026-12-11','17:30',NULL,'Europe/Paris','Buzz Lightyear Laser Blast','atracao','dlp','03992704-698d-474b-a721-a5ac3498edb9','Interior.',NULL,14,NULL,NULL),
('2026-12-11','18:20',NULL,'Europe/Paris','Pirates of the Caribbean (opcional)','atracao','dlp','0d822af0-bf02-47a7-bc29-672d2fa4f7ab','É no mesmo edifício do jantar. Escuro e com pequenas descidas: só se ela estiver para isso.',NULL,15,NULL,NULL),
('2026-12-11','19:00',NULL,'Europe/Paris','Jantar no Captain Jack''s','refeicao','dlp','8598d1c9-9693-4b10-a7a8-50077ba62a3f','✅ Reservado para 3 · incluído na meia pensão. Em Adventureland, dentro do edifício dos Piratas.',30,16,NULL,NULL),
('2026-12-11','21:00',NULL,'Europe/Paris','Disney Tales of Magic (castelo) ✨','espetaculo','dlp','7d0660a9-cc08-45c0-9ab7-2699f5369771','É à hora do fecho (hoje às 21h); a hora oficial do dia aparece aqui. Do Captain Jack''s ao castelo são 5 min: guardar lugar por volta das 20:40.',20,17,NULL,NULL),

-- ── Sábado, 12 — Disney Adventure World (Frozen) · almoço no Chez Rémy ─
('2026-12-12','07:15',NULL,'Europe/Paris','Pequeno-almoço no hotel','refeicao','hotel',NULL,'Incluído na meia pensão.',NULL,1,NULL,NULL),
('2026-12-12','07:40',NULL,'Europe/Paris','Sair para o parque','transporte','hotel',NULL,'Extra Magic Time às 8:00.',10,2,NULL,NULL),
('2026-12-12','08:00',NULL,'Europe/Paris','Frozen Ever After ❄️ — logo à abertura!','atracao','daw','630e2675-f9fc-4984-ba83-03daf5fc89ed','Extra Magic Time 8:00–9:00: é quando a fila é mais curta — e sábado vai estar cheio.',NULL,3,NULL,NULL),
('2026-12-12','08:45',NULL,'Europe/Paris','Raiponce Tangled Spin','atracao','daw','25556e4e-aa6c-41ff-b196-29967362345e',NULL,NULL,4,NULL,NULL),
('2026-12-12','09:40',NULL,'Europe/Paris','📲 Reservar Rencontre Royale (Anna & Elsa)','reserva','daw','9d20895f-b80c-48c1-8e74-0e153b762b37','Fila virtual na app Disneyland Paris, só dentro do parque. As vagas costumam abrir ~9:45 e ~14:00 e esgotam em minutos.',5,5,NULL,NULL),
('2026-12-12','10:00',NULL,'Europe/Paris','Disney Princess Cavalcade 👑','espetaculo','daw','943860c5-c931-4212-a387-9e5cd139179d','Costuma haver também às 11:25, 13:50 e 15:10.',10,6,NULL,NULL),
('2026-12-12','10:30',NULL,'Europe/Paris','Les Tapis Volants + Slinky Dog Zigzag Spin','atracao','daw','8e229723-51c1-4668-b956-5bc45305acd9',NULL,NULL,7,NULL,NULL),
('2026-12-12','11:30',NULL,'Europe/Paris','Ratatouille','atracao','daw','73e1c590-ef8f-496c-bf6c-d7e7fde0c7df','Interior, e mesmo ao lado do almoço.',NULL,8,NULL,NULL),
('2026-12-12','12:30',NULL,'Europe/Paris','Almoço no Bistrot Chez Rémy','refeicao','daw','6528b0e3-0e49-44f8-a2ca-b135a4d267a4','✅ Reservado para 3 · incluído na meia pensão. Na Place de Rémy, ao lado do Ratatouille.',30,9,NULL,NULL),
('2026-12-12','14:05',NULL,'Europe/Paris','Mickey and the Magician','espetaculo','daw','0f5cce1d-69ed-4fad-9505-a1914dd150cb','Interior. Costuma haver também às 15:10, 17:25 e 18:30.',10,10,NULL,NULL),
('2026-12-12','14:45',NULL,'Europe/Paris','Pausa / sesta no hotel (opcional)','pausa','hotel',NULL,NULL,NULL,11,NULL,NULL),
('2026-12-12','16:30',NULL,'Europe/Paris','World of Frozen ao anoitecer (luzes) ✨','passeio','daw',NULL,'O sol põe-se às 16:51.',NULL,12,48.86455,2.77410),
('2026-12-12','17:10',NULL,'Europe/Paris','Ring in the Season with Elsa and Anna 🎄❄️','espetaculo','daw','fd48752c-80dc-4993-aff2-3d6ea33593e4','Costuma haver sessões às 12:00, 12:45, 13:30, 16:25, 17:10 e 18:05.',15,13,NULL,NULL),
('2026-12-12','17:35',NULL,'Europe/Paris','The Arendelle Carollers (coro de Natal)','espetaculo','daw','fac316ef-3349-452c-b69e-775d8cb90d42',NULL,NULL,14,NULL,NULL),
('2026-12-12','18:15',NULL,'Europe/Paris','Jantar','refeicao','daw',NULL,'Fora da meia pensão (a refeição de hoje foi o almoço).',NULL,15,NULL,NULL),
('2026-12-12','19:25',NULL,'Europe/Paris','Acender da Árvore de Natal ✨','espetaculo','dlp','f536a088-893e-46a4-be13-8a7e80fd4c29','Na Town Square da Disneyland, a 5 min da entrada do Adventure World. Só dá hoje: na quinta e na sexta é à hora do jantar.',15,16,NULL,NULL),
('2026-12-12','21:50',NULL,'Europe/Paris','Disney Cascade of Lights (no lago) — opcional','espetaculo','daw','2c51b641-2398-4833-8e1a-346fd7fe09db','É ao fecho (22h); a hora oficial aparece aqui. Se ela já estiver a dormir, fica para outra viagem 😴',NULL,17,NULL,NULL),

-- ── Domingo, 13 — última manhã e regresso ───────────────────────────────
('2026-12-13','07:00',NULL,'Europe/Paris','Pequeno-almoço no hotel','refeicao','hotel',NULL,'Incluído na meia pensão.',NULL,1,NULL,NULL),
('2026-12-13','07:30',NULL,'Europe/Paris','Malas feitas + check-out','hotel','hotel',NULL,'Deixar as malas na receção (o hotel guarda-as). Check-out até às 11:00.',NULL,2,NULL,NULL),
('2026-12-13','08:00',NULL,'Europe/Paris','Extra Magic Time: repetir a favorita ❄️','atracao','daw','630e2675-f9fc-4984-ba83-03daf5fc89ed',NULL,NULL,3,NULL,NULL),
('2026-12-13','09:00',NULL,'Europe/Paris','Últimas voltas + lojas','passeio',NULL,NULL,NULL,NULL,4,48.87180,2.77810),
('2026-12-13','12:00',NULL,'Europe/Paris','Almoço','refeicao',NULL,NULL,'Fora da meia pensão.',NULL,5,NULL,NULL),
('2026-12-13','13:15',NULL,'Europe/Paris','Buscar as malas ao hotel','hotel','hotel',NULL,NULL,15,6,NULL,NULL),
('2026-12-13','13:45',NULL,'Europe/Paris','Disneyland → Orly (~1h)','transporte',NULL,NULL,'O check-in do TP437 fecha às 16:55. Contar com trânsito.',15,7,NULL,NULL),
('2026-12-13','16:55',NULL,'Europe/Paris','Fecho do check-in · TP437','voo','aeroporto',NULL,NULL,NULL,8,NULL,NULL),
('2026-12-13','17:40',NULL,'Europe/Paris','Voo TP437 Paris Orly → Lisboa','voo','aeroporto',NULL,'Chega às 19:15, hora de Lisboa.',NULL,9,NULL,NULL);
END;
$$;
