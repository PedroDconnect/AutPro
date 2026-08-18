import { Router } from "express";
import { fetchInstallationsByLocation } from "../services/vmpay";
import { getCachedLocations, getCachedMachines } from "../services/referenceCache";

export const maquinasRouter = Router();

// GET /api/clientes/:clienteId/maquinas
// Etapa 2 do fluxo: só é chamada depois que um cliente foi escolhido.
// client_id -> location_id[] (cache de /locations) -> installations por
// location (filtro server-side confirmado) -> machine_id -> asset_number
// (cache de /machines).
maquinasRouter.get("/:clienteId/maquinas", async (req, res) => {
  const clienteId = Number(req.params.clienteId);
  if (!Number.isInteger(clienteId)) {
    res.status(400).json({ erro: "clienteId inválido." });
    return;
  }

  try {
    const [locations, machines] = await Promise.all([getCachedLocations(), getCachedMachines()]);

    const locationIdsDoCliente = locations
      .filter((l) => l.client_id === clienteId)
      .map((l) => l.id);

    if (locationIdsDoCliente.length === 0) {
      res.json([]);
      return;
    }

    const instalacoesPorLocation = await Promise.all(
      locationIdsDoCliente.map((locationId) => fetchInstallationsByLocation(locationId))
    );
    const instalacoes = instalacoesPorLocation.flat();

    const machineById = new Map(machines.map((m) => [m.id, m]));
    const maquinasDoCliente = instalacoes
      .map((instalacao) => machineById.get(instalacao.machine_id))
      .filter((m): m is NonNullable<typeof m> => !!m)
      .map((m) => ({ machineId: m.id, assetNumber: m.asset_number }));

    // Remove duplicatas (uma máquina pode aparecer em mais de uma instalação histórica).
    const vistos = new Set<number>();
    const unicas = maquinasDoCliente.filter((m) => {
      if (vistos.has(m.machineId)) return false;
      vistos.add(m.machineId);
      return true;
    });

    res.json(unicas);
  } catch (error) {
    console.error("[GET /api/clientes/:clienteId/maquinas]", error);
    res.status(502).json({ erro: "Não foi possível buscar as máquinas desse cliente na VMPay." });
  }
});
