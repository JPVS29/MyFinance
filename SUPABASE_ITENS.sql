-- Executar uma única vez no Supabase > SQL Editor para guardar os artigos de cada despesa.
-- Acrescenta uma coluna JSONB opcional e não altera os movimentos existentes.
alter table public.movimentos_novo
  add column if not exists itens jsonb;
