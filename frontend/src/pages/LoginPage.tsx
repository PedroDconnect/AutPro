import { FormEvent, useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../auth/AuthContext";
import { buscarStatusInicial } from "../api/auth";
import { Button, Card, ErrorBanner, Input, Label } from "../components/ui";

export function LoginPage() {
  const { session, entrar, cadastrar } = useAuth();
  const location = useLocation();
  const [modo, setModo] = useState<"entrar" | "cadastrar">("entrar");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const { data: status } = useQuery({
    queryKey: ["bootstrap-status"],
    queryFn: buscarStatusInicial,
  });

  const podeCriarConta = status?.temUsuarios === false;

  useEffect(() => {
    if (!podeCriarConta && modo === "cadastrar") setModo("entrar");
  }, [podeCriarConta, modo]);

  if (session) {
    const destino = (location.state as { from?: Location })?.from?.pathname ?? "/";
    return <Navigate to={destino} replace />;
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setErro(null);
    setEnviando(true);
    try {
      if (modo === "entrar") {
        await entrar(email, senha);
      } else {
        await cadastrar(email, senha);
      }
    } catch (error) {
      setErro((error as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="min-h-screen bg-brand-cream flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-brand-olive flex items-center justify-center text-white font-bold text-xl mb-3">
            A
          </div>
          <h1 className="text-xl font-semibold text-brand-charcoal">AutPro</h1>
          <p className="text-sm text-brand-charcoal/55">Cálculo de reabastecimento · Connect Vending</p>
        </div>

        <Card>
          <form onSubmit={onSubmit} className="space-y-4">
            <h2 className="font-semibold text-brand-charcoal">
              {modo === "entrar" ? "Entrar" : "Criar a primeira conta (administrador)"}
            </h2>

            <div>
              <Label htmlFor="email">E-mail</Label>
              <Input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="senha">Senha</Label>
              <Input
                id="senha"
                type="password"
                required
                minLength={6}
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
              />
            </div>

            {erro && <ErrorBanner message={erro} />}

            <Button type="submit" disabled={enviando} className="w-full">
              {enviando ? "Enviando..." : modo === "entrar" ? "Entrar" : "Criar conta"}
            </Button>

            {podeCriarConta && (
              <button
                type="button"
                onClick={() => setModo(modo === "entrar" ? "cadastrar" : "entrar")}
                className="w-full text-center text-sm text-brand-blue hover:underline"
              >
                {modo === "entrar"
                  ? "Primeiro acesso? Criar conta de administrador"
                  : "Já tenho conta, quero entrar"}
              </button>
            )}
          </form>
        </Card>

        {!podeCriarConta && (
          <p className="text-center text-xs text-brand-charcoal/45 mt-4">
            Não tem uma conta? Peça para um administrador do sistema criar seu acesso.
          </p>
        )}
      </div>
    </div>
  );
}
