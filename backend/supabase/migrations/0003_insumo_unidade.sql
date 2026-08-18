-- AutPro — ajustes de schema para importar o planograma real
-- Rodar manualmente no SQL Editor do Supabase, depois de 0001 e 0002.
--
-- Motivação:
--   * O planograma real informa gramas/ml por dose, mas não a gramatura do
--     pacote comprado do fornecedor — isso será preenchido depois, insumo
--     por insumo. `gramatura_pacote` precisa aceitar null até lá.
--   * O planograma não separa marca do nome do produto para a maioria dos
--     itens — `marca` precisa aceitar null.
--   * Copo, mexedor, palheta e sachê são consumidos em UNIDADES inteiras por
--     dose (não em gramas) — precisa de uma coluna `unidade` para o sistema
--     saber como rotular/calcular cada insumo.
--   * Import em massa por nome precisa de um jeito de fazer upsert
--     idempotente — por isso a constraint unique em `produto`.

alter table insumo alter column marca drop not null;

alter table insumo drop constraint if exists insumo_gramatura_pacote_check;
alter table insumo alter column gramatura_pacote drop not null;
alter table insumo add constraint insumo_gramatura_pacote_check
  check (gramatura_pacote is null or gramatura_pacote > 0);

alter table insumo add column if not exists unidade text not null default 'g'
  check (unidade in ('g', 'unidade'));

alter table insumo add constraint insumo_produto_unique unique (produto);
