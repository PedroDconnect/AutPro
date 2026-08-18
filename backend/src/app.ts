import express from "express";
import cors from "cors";
import { authRouter } from "./routes/auth";
import { clientesRouter } from "./routes/clientes";
import { maquinasRouter } from "./routes/maquinas";
import { calculoRouter } from "./routes/calculo";
import { usuariosRouter } from "./routes/usuarios";
import { requireAdmin, requireAuth } from "./middleware/auth";

// App Express puro, sem app.listen() — importado tanto pelo server.ts (dev
// local, roda com app.listen) quanto pela função serverless da Vercel
// (api/index.ts), que só precisa do app em si.
const app = express();

app.use(cors());
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

// Rota pública: usada pela tela de login para saber se ainda não existe
// nenhum usuário (libera a tela de "criar conta" só nesse caso).
app.use("/api/auth", authRouter);

// A partir daqui, toda rota exige um usuário autenticado.
app.use("/api/clientes", requireAuth, clientesRouter);
app.use("/api/clientes", requireAuth, maquinasRouter);
app.use("/api/calculo", requireAuth, calculoRouter);

// Gestão de usuários: só admin.
app.use("/api/usuarios", requireAuth, requireAdmin, usuariosRouter);

export default app;
