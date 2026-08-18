import { Router } from "express";
import { getCachedClients } from "../services/referenceCache";

export const clientesRouter = Router();

// GET /api/clientes?search=texto
// Etapa 1 do fluxo: lista leve de clientes (id + nome), nunca traz vendas.
clientesRouter.get("/", async (req, res) => {
  try {
    const search = typeof req.query.search === "string" ? req.query.search.trim().toLowerCase() : "";
    const clients = await getCachedClients();

    const filtrados = search
      ? clients.filter((c) => c.name.toLowerCase().includes(search))
      : clients;

    res.json(
      filtrados.map((c) => ({
        id: c.id,
        nome: c.name,
      }))
    );
  } catch (error) {
    console.error("[GET /api/clientes]", error);
    res.status(502).json({ erro: "Não foi possível buscar a lista de clientes na VMPay." });
  }
});
