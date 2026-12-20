MYFINANCE — publicação no GitHub + Vercel

1) Abre config.js e substitui COLOCA_AQUI_A_TUA_SB_PUBLISHABLE_KEY pela tua chave sb_publishable_...
2) Guarda o ficheiro.
3) No GitHub, cria um repositório público ou privado chamado myfinance.
4) Carrega Add file > Upload files e arrasta TODOS os ficheiros desta pasta para a página.
5) Commit changes.
6) No Vercel, Add New > Project, importa o repositório myfinance e carrega Deploy.

Supabase:
- URL e Publishable key já estão preenchidos/configurados no config.js (falta inserir a chave).
- As tabelas esperadas são public.movimentos e public.orcamentos.
- Colunas esperadas: movimentos(user_id,tipo,descricao,categoria,valor,data,notas); orcamentos(user_id,categoria,limite).
- RLS deve estar ativado e as políticas devem limitar auth.uid() = user_id.
- Em Authentication > URL Configuration, depois de publicar, definir Site URL e Redirect URLs com o domínio do Vercel.

Nota: a app usa o Supabase para sincronizar os dados entre dispositivos. Para instalação no iPhone: abrir o endereço no Safari > Partilhar > Adicionar ao ecrã principal.
