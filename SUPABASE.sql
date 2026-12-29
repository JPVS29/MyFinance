-- Tabela nova da aplicação MyFinance. Não altera a tabela antiga public.movimentos.
-- A tabela movimentos_novo já foi criada no Supabase.

create index if not exists movimentos_novo_user_data_idx
  on public.movimentos_novo (user_id, data desc);

grant select, insert, update, delete on public.movimentos_novo to authenticated;
grant usage, select on sequence public.movimentos_novo_id_seq to authenticated;

-- Políticas de segurança: cada utilizador só acede aos seus próprios movimentos.
drop policy if exists "Ver movimentos próprios" on public.movimentos_novo;
create policy "Ver movimentos próprios"
on public.movimentos_novo for select to authenticated
using (auth.uid() = user_id);

drop policy if exists "Inserir movimentos próprios" on public.movimentos_novo;
create policy "Inserir movimentos próprios"
on public.movimentos_novo for insert to authenticated
with check (auth.uid() = user_id);

drop policy if exists "Editar movimentos próprios" on public.movimentos_novo;
create policy "Editar movimentos próprios"
on public.movimentos_novo for update to authenticated
using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Apagar movimentos próprios" on public.movimentos_novo;
create policy "Apagar movimentos próprios"
on public.movimentos_novo for delete to authenticated
using (auth.uid() = user_id);

-- Campo opcional para guardar a hora das despesas.
alter table public.movimentos_novo
  add column if not exists hora time;

-- Lista opcional de artigos/preços de cada despesa (versão 19).
alter table public.movimentos_novo
  add column if not exists itens jsonb;
