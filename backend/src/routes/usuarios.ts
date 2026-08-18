import { Router } from "express";
import { supabaseAdmin } from "../lib/supabaseAdmin";
import { Papel, requireMasterAdmin } from "../middleware/auth";

export const usuariosRouter = Router();

// GET /api/usuarios — lista todos os usuários (só admin).
usuariosRouter.get("/", async (_req, res) => {
  const { data, error } = await supabaseAdmin
    .from("profile")
    .select("id, email, role, created_at")
    .order("created_at");

  if (error) {
    console.error("[GET /api/usuarios]", error);
    res.status(502).json({ erro: "Não foi possível carregar os usuários." });
    return;
  }
  res.json(data);
});

type CriarUsuarioBody = {
  email?: string;
  senha?: string;
  papel?: Papel;
};

// POST /api/usuarios — cria um novo usuário com senha definida pelo admin (só admin).
usuariosRouter.post("/", async (req, res) => {
  const body = req.body as CriarUsuarioBody;

  if (!body.email || !body.email.includes("@")) {
    res.status(400).json({ erro: "Informe um e-mail válido." });
    return;
  }
  if (!body.senha || body.senha.length < 6) {
    res.status(400).json({ erro: "A senha deve ter pelo menos 6 caracteres." });
    return;
  }
  const papel: Papel = body.papel === "admin" ? "admin" : "usuario";

  const { data: criado, error: erroCriacao } = await supabaseAdmin.auth.admin.createUser({
    email: body.email,
    password: body.senha,
    email_confirm: true,
  });

  if (erroCriacao || !criado.user) {
    res.status(400).json({ erro: erroCriacao?.message ?? "Não foi possível criar o usuário." });
    return;
  }

  // O trigger on_auth_user_created já criou a linha em profile com papel
  // "usuario" (ou "admin" se for o primeiro usuário do sistema). Se o admin
  // escolheu "admin" explicitamente para um usuário que não é o primeiro,
  // ajustamos o papel aqui.
  if (papel === "admin") {
    const { error: erroAtualizacao } = await supabaseAdmin
      .from("profile")
      .update({ role: "admin" })
      .eq("id", criado.user.id);
    if (erroAtualizacao) {
      console.error("[POST /api/usuarios] falha ao promover a admin", erroAtualizacao);
    }
  }

  res.status(201).json({ id: criado.user.id, email: criado.user.email, role: papel });
});

type AtualizarPapelBody = {
  papel?: Papel;
};

// PATCH /api/usuarios/:id — altera o papel de outro usuário (só admin master).
usuariosRouter.patch("/:id", requireMasterAdmin, async (req, res) => {
  const { id } = req.params;
  const body = req.body as AtualizarPapelBody;

  if (body.papel !== "admin" && body.papel !== "usuario") {
    res.status(400).json({ erro: "Papel inválido. Use 'admin' ou 'usuario'." });
    return;
  }

  const { data: alvo, error: erroAlvo } = await supabaseAdmin
    .from("profile")
    .select("role")
    .eq("id", id)
    .single();

  if (erroAlvo || !alvo) {
    res.status(404).json({ erro: "Usuário não encontrado." });
    return;
  }
  if (alvo.role === "master_admin") {
    res.status(403).json({ erro: "O admin master não pode ser rebaixado por aqui." });
    return;
  }

  const { error: erroAtualizacao } = await supabaseAdmin
    .from("profile")
    .update({ role: body.papel })
    .eq("id", id);

  if (erroAtualizacao) {
    console.error("[PATCH /api/usuarios/:id]", erroAtualizacao);
    res.status(502).json({ erro: "Não foi possível atualizar o papel do usuário." });
    return;
  }

  res.json({ id, role: body.papel });
});

// DELETE /api/usuarios/:id — exclui o acesso de outro usuário (só admin master).
usuariosRouter.delete("/:id", requireMasterAdmin, async (req, res) => {
  const { id } = req.params;

  if (id === req.usuario?.id) {
    res.status(400).json({ erro: "Você não pode excluir a própria conta." });
    return;
  }

  const { data: alvo, error: erroAlvo } = await supabaseAdmin
    .from("profile")
    .select("role")
    .eq("id", id)
    .single();

  if (erroAlvo || !alvo) {
    res.status(404).json({ erro: "Usuário não encontrado." });
    return;
  }
  if (alvo.role === "master_admin") {
    res.status(403).json({ erro: "O admin master não pode ser excluído." });
    return;
  }

  const { error: erroExclusao } = await supabaseAdmin.auth.admin.deleteUser(id);
  if (erroExclusao) {
    console.error("[DELETE /api/usuarios/:id]", erroExclusao);
    res.status(502).json({ erro: "Não foi possível excluir o usuário." });
    return;
  }

  res.status(204).send();
});
