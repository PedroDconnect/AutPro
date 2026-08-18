import app from "./app";
import { env } from "./config/env";

// Entrada só para desenvolvimento local (npm run dev / npm start) — na
// Vercel, quem serve o app é api/index.ts, sem app.listen().
app.listen(env.port, () => {
  console.log(`AutPro backend rodando em http://localhost:${env.port}`);
});
