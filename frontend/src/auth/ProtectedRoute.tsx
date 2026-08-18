import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "./AuthContext";
import { LoadingState } from "../components/ui";

export function ProtectedRoute() {
  const { carregando, session } = useAuth();
  const location = useLocation();

  if (carregando) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-brand-cream">
        <LoadingState message="Carregando..." />
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
}

export function AdminRoute() {
  const { carregando, perfil } = useAuth();

  // Espera o perfil carregar antes de decidir — sem isso, uma navegação
  // direta a uma rota de admin chega a montar a página (e disparar suas
  // consultas) por um instante antes do redirecionamento, para qualquer
  // usuário logado.
  if (carregando) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-brand-cream">
        <LoadingState message="Carregando..." />
      </div>
    );
  }

  if (perfil?.role !== "admin" && perfil?.role !== "master_admin") {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}
