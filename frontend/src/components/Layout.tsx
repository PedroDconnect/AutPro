import { useEffect, useRef, useState } from "react";
import { NavLink, useLocation, useNavigate, Outlet } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

const navItemClass = ({ isActive }: { isActive: boolean }) =>
  [
    "px-4 py-2 rounded-xl text-sm font-medium transition-colors",
    isActive
      ? "bg-white text-brand-olive shadow-sm"
      : "text-white/85 hover:bg-white/10 hover:text-white",
  ].join(" ");

const CADASTROS = [
  { to: "/insumos", rotulo: "Insumos" },
  { to: "/marcas", rotulo: "Marcas" },
  { to: "/codigos", rotulo: "Códigos" },
];

function MenuCadastros() {
  const [aberto, setAberto] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement>(null);
  const emCadastros = CADASTROS.some((c) => location.pathname.startsWith(c.to));

  useEffect(() => {
    function onClickFora(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setAberto(false);
      }
    }
    document.addEventListener("mousedown", onClickFora);
    return () => document.removeEventListener("mousedown", onClickFora);
  }, []);

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setAberto((a) => !a)}
        className={[
          "px-4 py-2 rounded-xl text-sm font-medium transition-colors flex items-center gap-1.5",
          emCadastros ? "bg-white text-brand-olive shadow-sm" : "text-white/85 hover:bg-white/10 hover:text-white",
        ].join(" ")}
      >
        Cadastros
        <span className={`text-xs transition-transform ${aberto ? "rotate-180" : ""}`}>▾</span>
      </button>
      {aberto && (
        <div className="absolute z-10 mt-1.5 w-48 rounded-xl border border-black/10 bg-white shadow-card py-1.5 left-0">
          {CADASTROS.map((c) => (
            <button
              key={c.to}
              type="button"
              onClick={() => {
                navigate(c.to);
                setAberto(false);
              }}
              className={[
                "w-full text-left px-4 py-2 text-sm",
                location.pathname.startsWith(c.to)
                  ? "text-brand-olive font-medium bg-brand-olive/5"
                  : "text-brand-charcoal hover:bg-black/[0.03]",
              ].join(" ")}
            >
              {c.rotulo}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function Layout() {
  const { perfil, sair } = useAuth();
  const isAdmin = perfil?.role === "admin" || perfil?.role === "master_admin";

  return (
    <div className="min-h-full flex flex-col">
      <header className="bg-brand-olive">
        <div className="mx-auto max-w-6xl px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center text-white font-bold text-lg">
              A
            </div>
            <div>
              <p className="text-white font-semibold leading-tight text-lg">AutPro</p>
              <p className="text-white/75 text-xs leading-tight">
                Cálculo de reabastecimento · Connect Vending
              </p>
            </div>
          </div>
          <nav className="flex items-center gap-2">
            <NavLink to="/" end className={navItemClass}>
              Calcular reabastecimento
            </NavLink>
            {isAdmin && (
              <>
                <MenuCadastros />
                <NavLink to="/usuarios" className={navItemClass}>
                  Usuários
                </NavLink>
              </>
            )}
          </nav>
          <div className="flex items-center gap-3">
            {perfil && <span className="text-white/80 text-xs">{perfil.email}</span>}
            <button
              type="button"
              onClick={sair}
              className="text-sm text-white/85 hover:text-white hover:bg-white/10 rounded-xl px-3 py-1.5 transition-colors"
            >
              Sair
            </button>
          </div>
        </div>
      </header>
      <main className="flex-1">
        <div className="mx-auto max-w-6xl px-6 py-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
