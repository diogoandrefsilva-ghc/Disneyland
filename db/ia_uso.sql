-- =====================================================================
-- Disneyland — registo no catálogo do `ia_uso` (registo central de
-- acessos à IA, partilhado pelas apps do projeto; painel AI-API-Control).
--
-- O schema `ia_uso` NÃO é desta app (vive no mesmo projeto Supabase e é
-- gerido pelo AI-API-Control). Aqui só se declara a função da IA do plano
-- e a sua funcionalidade, para o painel as mostrar com nome.
-- Idempotente: pode voltar a correr-se. Corre ANTES do deploy da função.
--
-- Cada pedido grava uma linha em `ia_uso.registos` a partir da Edge
-- Function (supabase/functions/disney-ia), com:
--   app = 'disney', funcao = 'disney-ia', funcionalidade = 'rever'
--   (Rever o plano) ou 'encaixar' (✨ Onde encaixar? numa atração),
--   modelo = o modelo que respondeu (gemini-flash-latest, …, ou
--   claude-haiku-5-5 — é o modelo que diz ao painel de que conta é a
--   linha: google ou anthropic), tokens e custo estimado pelas tabelas
--   ia_uso.precos × ia_uso.contas. Nunca o texto do pedido.
-- =====================================================================

INSERT INTO ia_uso.funcoes (funcao, grounding, nota, app) VALUES
  ('disney-ia', false, 'Disneyland: pedido em texto → propostas de ajuste ao plano do dia, ou onde encaixar uma atração (Gemini Flash ou Claude Haiku, à escolha); nunca pesquisa', 'disney')
ON CONFLICT (funcao) DO NOTHING;

INSERT INTO ia_uso.funcionalidades (funcao, chave, nome) VALUES
  ('disney-ia', 'rever', 'Rever o plano com IA'),
  ('disney-ia', 'encaixar', 'Onde encaixar uma atração (IA)')
ON CONFLICT (funcao, chave) DO NOTHING;
