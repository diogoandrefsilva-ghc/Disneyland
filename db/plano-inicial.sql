-- =====================================================================
-- O plano inicial (proposta de 08/12/2026, para editar na app).
-- Só insere se o plano estiver VAZIO — correr outra vez não duplica nada.
--
-- Horários dos parques (api.themeparks.wiki, lidos a 08/12/2026):
--   qui 10/12  Disneyland Park 9–22 · Adventure World 9–22 · Extra Magic 8–9
--   sex 11/12  Disneyland Park 9–21 · Adventure World 9–21 · Extra Magic 8–9
--   sáb 12/12  Disneyland Park 9–22 · Adventure World 9–22 · Extra Magic 8–9
--   dom 13/12  Disneyland Park 9–22 · Adventure World 9–22 · Extra Magic 8–9
-- As horas dos espetáculos são as de 08/12; a app mostra as oficiais de cada
-- dia ao lado e a vigia avisa se não baterem.
-- =====================================================================
DO $$
BEGIN
IF EXISTS (SELECT 1 FROM disney.plano) THEN RETURN; END IF;

INSERT INTO disney.plano (dia, hora, fim, fuso, titulo, tipo, parque, entidade_id, nota, lembrar_min, ordem) VALUES
-- ── Quinta, 10 — chegada ───────────────────────────────────────────────
('2026-12-10','06:30',NULL,'Europe/Lisbon','Chegar ao aeroporto de Lisboa','transporte','aeroporto',NULL,'O check-in do TP432 fecha às 07:15.',NULL,1),
('2026-12-10','07:15',NULL,'Europe/Lisbon','Fecho do check-in · TP432','voo','aeroporto',NULL,NULL,NULL,2),
('2026-12-10','08:15',NULL,'Europe/Lisbon','Voo TP432 Lisboa → Paris Orly','voo','aeroporto',NULL,'Chega às 11:45, hora de Paris (+1h). 2h30 de voo.',NULL,3),
('2026-12-10','11:45',NULL,'Europe/Paris','Chegada a Paris Orly','voo','aeroporto',NULL,'A partir daqui, tudo em hora de Paris.',NULL,4),
('2026-12-10','12:30',NULL,'Europe/Paris','Orly → Disneyland','transporte',NULL,NULL,'Magical Shuttle (~1h, deixa nos hotéis Disney) ou táxi/Uber (~70–100 €).',NULL,5),
('2026-12-10','13:45',NULL,'Europe/Paris','Hotel Cheyenne · check-in','hotel','hotel',NULL,'Quartos prontos a partir das 15h: se não estiver pronto, deixar as malas e ir para o parque. 15–20 min a pé até aos parques, ou o autocarro gratuito.',NULL,6),
('2026-12-10','14:30',NULL,'Europe/Paris','Disneyland Park · Main Street de Natal 🎄','passeio','dlp',NULL,NULL,NULL,7),
('2026-12-10','15:00',NULL,'Europe/Paris','"it''s a small world"','atracao','dlp','ce87a0fe-c644-475e-abb6-9727e05cebff','Interior — boa se chover.',NULL,8),
('2026-12-10','15:55',NULL,'Europe/Paris','Desfile de Natal · Mickey''s Dazzling Christmas Parade!','espetaculo','dlp','33abfdae-8cbc-4d10-bde7-5a72d3ba3e12','Costuma haver 2.ª passagem ao fim da tarde (por volta das 17:45). Guardar lugar 20–30 min antes.',20,9),
('2026-12-10','17:00',NULL,'Europe/Paris','Dumbo + Le Carrousel de Lancelot','atracao','dlp','46406e4a-4a02-4d30-89bc-ef1ed63c1ff9',NULL,NULL,10),
('2026-12-10','18:30',NULL,'Europe/Paris','Jantar','refeicao','dlp',NULL,NULL,NULL,11),
('2026-12-10','19:25',NULL,'Europe/Paris','Acender da Árvore de Natal ✨','espetaculo','dlp','f536a088-893e-46a4-be13-8a7e80fd4c29','Em Town Square, ao fundo da Main Street.',15,12),
('2026-12-10','22:00',NULL,'Europe/Paris','Disney Tales of Magic (castelo) — se ela aguentar 😴','espetaculo','dlp','7d0660a9-cc08-45c0-9ab7-2699f5369771','É ao fecho do parque; a hora oficial do dia aparece aqui.',NULL,13),

-- ── Sexta, 11 — Disney Adventure World (Frozen) ───────────────────────
('2026-12-11','07:15',NULL,'Europe/Paris','Pequeno-almoço no hotel','refeicao','hotel',NULL,NULL,NULL,1),
('2026-12-11','07:40',NULL,'Europe/Paris','Sair para o parque','transporte','hotel',NULL,'Extra Magic Time às 8:00 (hóspedes Disney).',10,2),
('2026-12-11','08:00',NULL,'Europe/Paris','Frozen Ever After ❄️ — logo à abertura!','atracao','daw','630e2675-f9fc-4984-ba83-03daf5fc89ed','Extra Magic Time 8:00–9:00: é quando a fila é mais curta.',NULL,3),
('2026-12-11','08:45',NULL,'Europe/Paris','Raiponce Tangled Spin','atracao','daw','25556e4e-aa6c-41ff-b196-29967362345e',NULL,NULL,4),
('2026-12-11','09:40',NULL,'Europe/Paris','📲 Reservar Rencontre Royale (Anna & Elsa)','reserva','daw','9d20895f-b80c-48c1-8e74-0e153b762b37','Fila virtual na app Disneyland Paris, só dentro do parque. As vagas costumam abrir ~9:45 e ~14:00 e esgotam em minutos.',5,5),
('2026-12-11','10:00',NULL,'Europe/Paris','Disney Princess Cavalcade 👑','espetaculo','daw','943860c5-c931-4212-a387-9e5cd139179d','Costuma haver também às 11:25, 13:50 e 15:10.',10,6),
('2026-12-11','10:30',NULL,'Europe/Paris','Les Tapis Volants + Slinky Dog Zigzag Spin','atracao','daw','8e229723-51c1-4668-b956-5bc45305acd9',NULL,NULL,7),
('2026-12-11','11:15',NULL,'Europe/Paris','Ratatouille','atracao','daw','73e1c590-ef8f-496c-bf6c-d7e7fde0c7df','Interior.',NULL,8),
('2026-12-11','12:00',NULL,'Europe/Paris','Ring in the Season with Elsa and Anna 🎄❄️','espetaculo','daw','fd48752c-80dc-4993-aff2-3d6ea33593e4','Costuma haver sessões às 12:00, 12:45, 13:30, 16:25, 17:10 e 18:05.',15,9),
('2026-12-11','12:30',NULL,'Europe/Paris','Almoço em Arendelle','refeicao','daw',NULL,'Ex.: Nordic Crowns Tavern (World of Frozen).',NULL,10),
('2026-12-11','13:10',NULL,'Europe/Paris','The Arendelle Carollers (coro de Natal)','espetaculo','daw','fac316ef-3349-452c-b69e-775d8cb90d42',NULL,NULL,11),
('2026-12-11','14:00',NULL,'Europe/Paris','Pausa / sesta no hotel (opcional)','pausa','hotel',NULL,NULL,NULL,12),
('2026-12-11','16:30',NULL,'Europe/Paris','World of Frozen ao anoitecer (luzes) ✨','passeio','daw',NULL,'O sol põe-se às 16:51.',NULL,13),
('2026-12-11','17:25',NULL,'Europe/Paris','Mickey and the Magician','espetaculo','daw','0f5cce1d-69ed-4fad-9505-a1914dd150cb','Interior.',10,14),
('2026-12-11','18:30',NULL,'Europe/Paris','Jantar','refeicao','daw',NULL,NULL,NULL,15),
('2026-12-11','20:50',NULL,'Europe/Paris','Disney Cascade of Lights (no lago)','espetaculo','daw','2c51b641-2398-4833-8e1a-346fd7fe09db','É ao fecho (neste dia o parque fecha às 21h); a hora oficial aparece aqui.',15,16),

-- ── Sábado, 12 — Disneyland Park (princesas e Natal) ────────────────────
('2026-12-12','07:15',NULL,'Europe/Paris','Pequeno-almoço no hotel','refeicao','hotel',NULL,NULL,NULL,1),
('2026-12-12','07:40',NULL,'Europe/Paris','Sair para o parque','transporte','hotel',NULL,'Extra Magic Time às 8:00.',10,2),
('2026-12-12','08:00',NULL,'Europe/Paris','Peter Pan''s Flight — logo à abertura','atracao','dlp','7c5b2c2d-1082-4e5c-b155-dc492db16e6e','Das filas mais longas do parque — e sábado vai estar mais cheio.',NULL,3),
('2026-12-12','08:30',NULL,'Europe/Paris','Mad Hatter''s Tea Cups + Dumbo','atracao','dlp','bcc5567f-f00b-4a7d-8ee6-526cc8d3d5de',NULL,NULL,4),
('2026-12-12','09:40',NULL,'Europe/Paris','📲 Reservar Princess Pavilion (princesas)','reserva','dlp','14924bd7-ffbf-47ee-a96e-2d5bd3fb5f25','Fila virtual na app Disneyland Paris, só dentro do parque. Vagas ~9:45 e ~14:00 (confirmar na app).',5,5),
('2026-12-12','10:00',NULL,'Europe/Paris','Galeria da Bela Adormecida (castelo) + Dragão','atracao','dlp','38bafc85-cb48-488e-aa68-3e2d01ae6a10','O dragão por baixo do castelo pode assustar um bocadinho.',NULL,6),
('2026-12-12','10:40',NULL,'Europe/Paris','Let''s Save Christmas with Minnie and Mrs. Claus','espetaculo','dlp','b2a96c09-dfd1-4f67-a923-f138535e3687','Costuma haver também às 11:20, 14:00 e 14:45.',10,7),
('2026-12-12','11:30',NULL,'Europe/Paris','Le Pays des Contes de Fées + Casey Jr.','atracao','dlp','9056906c-0030-4951-be5e-44ac1f273491',NULL,NULL,8),
('2026-12-12','12:15',NULL,'Europe/Paris','Almoço','refeicao','dlp',NULL,'Se houver reserva: Auberge de Cendrillon (refeição com princesas).',NULL,9),
('2026-12-12','13:15',NULL,'Europe/Paris','Disney Princess Holiday Season Celebration 👑🎄','espetaculo','dlp','000d0808-5322-4e37-81b4-1ede6118007e',NULL,15,10),
('2026-12-12','14:25',NULL,'Europe/Paris','Princess Aurora''s Magical Wishes','espetaculo','dlp','c33ca364-5b9b-45f9-813e-8d0f820fdd18',NULL,10,11),
('2026-12-12','15:00',NULL,'Europe/Paris','Conhecer o Pai Natal 🎅','personagem','dlp','6ae88707-01d8-4edc-a214-79dd0ddfe04a','Ver na app oficial onde e quando.',NULL,12),
('2026-12-12','15:55',NULL,'Europe/Paris','Desfile de Natal (se não viram no 1.º dia)','espetaculo','dlp','33abfdae-8cbc-4d10-bde7-5a72d3ba3e12',NULL,20,13),
('2026-12-12','16:45',NULL,'Europe/Paris','Pausa / lanche','pausa','dlp',NULL,NULL,NULL,14),
('2026-12-12','17:30',NULL,'Europe/Paris','Buzz Lightyear ou Pirates of the Caribbean','atracao','dlp','03992704-698d-474b-a721-a5ac3498edb9','Interiores — boas se chover.',NULL,15),
('2026-12-12','18:30',NULL,'Europe/Paris','Jantar','refeicao','dlp',NULL,NULL,NULL,16),
('2026-12-12','19:25',NULL,'Europe/Paris','Acender da Árvore de Natal ✨','espetaculo','dlp','f536a088-893e-46a4-be13-8a7e80fd4c29',NULL,15,17),
('2026-12-12','22:00',NULL,'Europe/Paris','Disney Tales of Magic (opcional)','espetaculo','dlp','7d0660a9-cc08-45c0-9ab7-2699f5369771',NULL,NULL,18),

-- ── Domingo, 13 — última manhã e regresso ───────────────────────────────
('2026-12-13','07:00',NULL,'Europe/Paris','Malas feitas + check-out','hotel','hotel',NULL,'Check-out até às 11:00; o hotel guarda as malas.',NULL,1),
('2026-12-13','08:00',NULL,'Europe/Paris','Extra Magic Time: repetir a favorita ❄️','atracao','daw','630e2675-f9fc-4984-ba83-03daf5fc89ed',NULL,NULL,2),
('2026-12-13','09:00',NULL,'Europe/Paris','Últimas voltas + lojas','passeio',NULL,NULL,NULL,NULL,3),
('2026-12-13','12:00',NULL,'Europe/Paris','Almoço','refeicao',NULL,NULL,NULL,NULL,4),
('2026-12-13','13:15',NULL,'Europe/Paris','Buscar as malas ao hotel','hotel','hotel',NULL,NULL,15,5),
('2026-12-13','13:45',NULL,'Europe/Paris','Disneyland → Orly (~1h)','transporte',NULL,NULL,'O check-in do TP437 fecha às 16:55. Contar com trânsito.',15,6),
('2026-12-13','16:55',NULL,'Europe/Paris','Fecho do check-in · TP437','voo','aeroporto',NULL,NULL,NULL,7),
('2026-12-13','17:40',NULL,'Europe/Paris','Voo TP437 Paris Orly → Lisboa','voo','aeroporto',NULL,'Chega às 19:15, hora de Lisboa.',NULL,8);
END;
$$;
