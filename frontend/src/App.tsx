import { Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { CalculoPage } from "./pages/CalculoPage";
import { InsumosPage } from "./pages/InsumosPage";
import { CodigosPage } from "./pages/CodigosPage";
import { MarcasPage } from "./pages/MarcasPage";
import { UsuariosPage } from "./pages/UsuariosPage";
import { LoginPage } from "./pages/LoginPage";
import { AdminRoute, ProtectedRoute } from "./auth/ProtectedRoute";

export default function App() {
  return (
    <Routes>
      <Route path="login" element={<LoginPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route index element={<CalculoPage />} />
          <Route element={<AdminRoute />}>
            <Route path="insumos" element={<InsumosPage />} />
            <Route path="marcas" element={<MarcasPage />} />
            <Route path="codigos" element={<CodigosPage />} />
            <Route path="usuarios" element={<UsuariosPage />} />
          </Route>
        </Route>
      </Route>
    </Routes>
  );
}
