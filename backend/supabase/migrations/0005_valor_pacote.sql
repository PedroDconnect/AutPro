-- AutPro — preço do pacote/caixa, para projeção de gasto no cálculo
-- Rodar manualmente no SQL Editor do Supabase, depois de 0001 a 0004.
--
-- Segue o mesmo padrão de gramatura_pacote: nullable, porque no início
-- ninguém vai ter o preço de compra de cada insumo cadastrado ainda — o
-- cálculo mostra a projeção de gasto só com o que já tem preço, e sinaliza
-- separadamente o que falta preencher.

alter table insumo add column if not exists valor_pacote numeric;
alter table insumo add constraint insumo_valor_pacote_check
  check (valor_pacote is null or valor_pacote > 0);
