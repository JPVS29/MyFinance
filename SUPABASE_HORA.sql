-- Executar uma única vez no Supabase > SQL Editor para permitir guardar a hora opcional das despesas.
alter table public.movimentos_novo
  add column if not exists hora time;
