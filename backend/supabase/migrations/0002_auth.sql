-- AutPro — controle de acesso (autenticação + papéis)
-- Rodar manualmente no SQL Editor do Supabase, depois de 0001_init.sql.
--
-- Regras:
--   * O primeiro usuário que se cadastra vira "admin" automaticamente.
--   * Todo usuário seguinte entra como "usuario" (só consulta/calcula).
--   * Só admin pode ler/criar/editar/excluir insumo, codigo e
--     codigo_insumo_vinculo. Usuário comum não tem acesso direto a essas
--     tabelas (ele só interage com elas indiretamente via POST /api/calculo,
--     que roda no backend com a service key).

-- ---------------------------------------------------------------------------
-- profile: 1:1 com auth.users, guarda o papel (role) de cada usuário
-- ---------------------------------------------------------------------------
create table if not exists profile (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  role text not null check (role in ('admin', 'usuario')),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Ao criar um usuário em auth.users (signup público ou admin.createUser),
-- cria automaticamente a linha em profile. Primeiro usuário do sistema =
-- admin; os demais entram como "usuario".
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profile (id, email, role)
  values (
    new.id,
    new.email,
    case when not exists (select 1 from public.profile) then 'admin' else 'usuario' end
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Helper usado pelas policies de RLS: é admin quem tem profile.role = 'admin'.
-- security definer + search_path fixo evita recursão de RLS ao consultar
-- a própria tabela profile.
-- ---------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.profile where id = auth.uid() and role = 'admin'
  );
$$;

-- ---------------------------------------------------------------------------
-- RLS de profile: cada usuário vê a própria linha; admin vê todas.
-- Não existe policy de insert/update/delete para authenticated/anon — todo
-- registro é criado pelo trigger (signup) ou pelo backend com a service key
-- (criação de usuário pelo admin).
-- ---------------------------------------------------------------------------
alter table profile enable row level security;

drop policy if exists profile_select_own_or_admin on profile;
create policy profile_select_own_or_admin on profile
  for select
  to authenticated
  using (auth.uid() = id or public.is_admin());

-- ---------------------------------------------------------------------------
-- Troca as policies permissivas de 0001_init.sql: agora só admin acessa
-- insumo/codigo/codigo_insumo_vinculo (leitura e escrita). Usuário comum não
-- tem acesso direto a essas tabelas.
-- ---------------------------------------------------------------------------
drop policy if exists insumo_allow_all on insumo;
create policy insumo_admin_all on insumo
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists codigo_allow_all on codigo;
create policy codigo_admin_all on codigo
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists vinculo_allow_all on codigo_insumo_vinculo;
create policy vinculo_admin_all on codigo_insumo_vinculo
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());
