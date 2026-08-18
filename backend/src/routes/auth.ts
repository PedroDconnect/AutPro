import { Router } from "express";
import { supabaseAdmin } from "../lib/supabaseAdmin";

export const authRouter = Router();

// GET /api/auth/bootstrap-status — rota pública (sem login).
// Diz ao front-end se já existe algum usuário cadastrado, para decidir se
// mostra a tela de "criar conta" (só existe antes do primeiro admin) ou
// só a tela de login.
authRouter.get("/bootstrap-status", async (_req, res) => {
  const { count, error } = await supabaseAdmin
    .from("profile")
    .select("id", { count: "exact", head: true });

  if (error) {
    console.error("[GET /api/auth/bootstrap-status]", error);
    res.status(502).json({ erro: "Não foi possível verificar o status do sistema." });
    return;
  }

  res.json({ temUsuarios: (count ?? 0) > 0 });
});

type BootstrapBody = {
  email?: string;
  senha?: string;
};

// POST /api/auth/bootstrap — rota pública, mas só funciona uma vez: cria o
// primeiro usuário (admin) do sistema. Depois que existe ao menos um
// usuário, sempre responde 403 — novas contas só podem ser criadas por um
// admin já logado, em /api/usuarios.
//
// Usa admin.createUser (com email_confirm: true) em vez de um signup comum
// porque este projeto Supabase exige confirmação de e-mail por padrão, e a
// senha já é definida na hora — igual ao fluxo de criação de usuário pelo
// admin, sem depender de e-mail de confirmação chegar.
authRouter.post("/bootstrap", async (req, res) => {
  const body = req.body as BootstrapBody;

  if (!body.email || !body.email.includes("@")) {
    res.status(400).json({ erro: "Informe um e-mail válido." });
    return;
  }
  if (!body.senha || body.senha.length < 6) {
    res.status(400).json({ erro: "A senha deve ter pelo menos 6 caracteres." });
    return;
  }

  const { count, error: erroContagem } = await supabaseAdmin
    .from("profile")
    .select("id", { count: "exact", head: true });

  if (erroContagem) {
    console.error("[POST /api/auth/bootstrap]", erroContagem);
    res.status(502).json({ erro: "Não foi possível verificar o status do sistema." });
    return;
  }
  if ((count ?? 0) > 0) {
    res.status(403).json({ erro: "Já existe um administrador cadastrado. Peça para ele criar seu acesso." });
    return;
  }

  const { data: criado, error: erroCriacao } = await supabaseAdmin.auth.admin.createUser({
    email: body.email,
    password: body.senha,
    email_confirm: true,
  });

  if (erroCriacao || !criado.user) {
    res.status(400).json({ erro: erroCriacao?.message ?? "Não foi possível criar a conta." });
    return;
  }

  res.status(201).json({ id: criado.user.id, email: criado.user.email });
});
