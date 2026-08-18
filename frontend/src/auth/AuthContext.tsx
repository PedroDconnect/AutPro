import { Session } from "@supabase/supabase-js";
import { createContext, ReactNode, useContext, useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { criarContaInicial } from "../api/auth";

export type Papel = "admin" | "usuario" | "master_admin";

export type Perfil = {
  id: string;
  email: string;
  role: Papel;
};

type AuthContextValue = {
  carregando: boolean;
  session: Session | null;
  perfil: Perfil | null;
  entrar: (email: string, senha: string) => Promise<void>;
  cadastrar: (email: string, senha: string) => Promise<void>;
  sair: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

async function buscarPerfil(userId: string): Promise<Perfil | null> {
  const { data, error } = await supabase
    .from("profile")
    .select("id, email, role")
    .eq("id", userId)
    .single();
  if (error || !data) return null;
  return { id: data.id, email: data.email, role: data.role as Papel };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [carregando, setCarregando] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [perfil, setPerfil] = useState<Perfil | null>(null);

  useEffect(() => {
    let ativo = true;

    async function carregarSessaoInicial() {
      const { data } = await supabase.auth.getSession();
      if (!ativo) return;
      setSession(data.session);
      if (data.session) {
        setPerfil(await buscarPerfil(data.session.user.id));
      }
      setCarregando(false);
    }
    carregarSessaoInicial();

    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, novaSession) => {
      setSession(novaSession);
      if (novaSession) {
        setPerfil(await buscarPerfil(novaSession.user.id));
      } else {
        setPerfil(null);
      }
    });

    return () => {
      ativo = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  async function entrar(email: string, senha: string) {
    const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
    if (error) throw new Error(traduzirErro(error.message));
  }

  async function cadastrar(email: string, senha: string) {
    // Cria a primeira conta (admin) via backend, com senha já definida —
    // este projeto Supabase exige confirmação de e-mail, então um signUp
    // comum deixaria o usuário sem sessão até confirmar o e-mail.
    await criarContaInicial(email, senha);
    await entrar(email, senha);
  }

  async function sair() {
    await supabase.auth.signOut();
  }

  return (
    <AuthContext.Provider value={{ carregando, session, perfil, entrar, cadastrar, sair }}>
      {children}
    </AuthContext.Provider>
  );
}

function traduzirErro(mensagem: string): string {
  if (mensagem.includes("Invalid login credentials")) return "E-mail ou senha incorretos.";
  if (mensagem.includes("User already registered")) return "Já existe uma conta com esse e-mail.";
  if (mensagem.includes("Password should be at least")) return "A senha deve ter pelo menos 6 caracteres.";
  return mensagem;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth precisa estar dentro de <AuthProvider>.");
  return context;
}
