import { NextFunction, Request, Response } from "express";
import { supabaseAdmin } from "../lib/supabaseAdmin";

export type Papel = "admin" | "usuario" | "master_admin";

export type UsuarioAutenticado = {
  id: string;
  email: string;
  papel: Papel;
};

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      usuario?: UsuarioAutenticado;
    }
  }
}

function extrairToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) return null;
  return header.slice("Bearer ".length);
}

/**
 * Valida o token de sessão do Supabase (enviado pelo front-end) e carrega o
 * papel (role) do usuário a partir da tabela profile. Todas as rotas de
 * /api exigem um usuário autenticado — não existe mais acesso anônimo.
 */
export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = extrairToken(req);
  if (!token) {
    res.status(401).json({ erro: "Não autenticado." });
    return;
  }

  const { data: userData, error: userError } = await supabaseAdmin.auth.getUser(token);
  if (userError || !userData.user) {
    res.status(401).json({ erro: "Sessão inválida ou expirada." });
    return;
  }

  const { data: profile, error: profileError } = await supabaseAdmin
    .from("profile")
    .select("role, email")
    .eq("id", userData.user.id)
    .single();

  if (profileError || !profile) {
    res.status(401).json({ erro: "Usuário sem perfil cadastrado." });
    return;
  }

  req.usuario = {
    id: userData.user.id,
    email: profile.email,
    papel: profile.role as Papel,
  };
  next();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (req.usuario?.papel !== "admin" && req.usuario?.papel !== "master_admin") {
    res.status(403).json({ erro: "Apenas administradores podem realizar essa ação." });
    return;
  }
  next();
}

export function requireMasterAdmin(req: Request, res: Response, next: NextFunction) {
  if (req.usuario?.papel !== "master_admin") {
    res.status(403).json({ erro: "Apenas o admin master pode realizar essa ação." });
    return;
  }
  next();
}
