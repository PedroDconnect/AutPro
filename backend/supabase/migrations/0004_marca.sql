-- AutPro — marca vira uma entidade própria (cadastro dedicado)
-- Rodar manualmente no SQL Editor do Supabase, depois de 0001, 0002 e 0003.
--
-- Antes: insumo.marca era texto livre. Agora é um cadastro à parte
-- (tabela marca), e insumo aponta pra ela por marca_id — o usuário
-- cadastra a marca uma vez e reaproveita em quantos insumos quiser.

create table if not exists marca (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_marca_updated_at on marca;
create trigger trg_marca_updated_at
  before update on marca
  for each row execute function set_updated_at();

alter table marca enable row level security;

drop policy if exists marca_admin_all on marca;
create policy marca_admin_all on marca
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- migra os valores de marca já existentes em insumo (texto livre) para a
-- nova tabela, depois troca a coluna por uma referência (marca_id).
insert into marca (nome)
select distinct marca from insumo where marca is not null
on conflict (nome) do nothing;

alter table insumo add column if not exists marca_id uuid references marca (id) on delete set null;

update insumo set marca_id = marca.id
from marca
where insumo.marca = marca.nome;

alter table insumo drop column if exists marca;
