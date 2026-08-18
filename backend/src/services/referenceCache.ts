import {
  fetchAllClients,
  fetchAllLocations,
  fetchAllMachines,
  VmpayClient,
  VmpayLocation,
  VmpayMachine,
} from "./vmpay";

const TTL_MS = 15 * 60 * 1000; // 15 minutos

type CacheEntry<T> = { data: T; fetchedAt: number };

function isFresh(entry: CacheEntry<unknown> | undefined): boolean {
  return !!entry && Date.now() - entry.fetchedAt < TTL_MS;
}

let clientsCache: CacheEntry<VmpayClient[]> | undefined;
let locationsCache: CacheEntry<VmpayLocation[]> | undefined;
let machinesCache: CacheEntry<VmpayMachine[]> | undefined;

// Evita disparar múltiplas buscas simultâneas para o mesmo recurso quando
// várias requisições chegam antes do cache ser populado pela primeira vez.
let clientsInFlight: Promise<VmpayClient[]> | undefined;
let locationsInFlight: Promise<VmpayLocation[]> | undefined;
let machinesInFlight: Promise<VmpayMachine[]> | undefined;

export async function getCachedClients(): Promise<VmpayClient[]> {
  if (isFresh(clientsCache)) return clientsCache!.data;
  if (!clientsInFlight) {
    clientsInFlight = fetchAllClients().finally(() => {
      clientsInFlight = undefined;
    });
  }
  const data = await clientsInFlight;
  clientsCache = { data, fetchedAt: Date.now() };
  return data;
}

export async function getCachedLocations(): Promise<VmpayLocation[]> {
  if (isFresh(locationsCache)) return locationsCache!.data;
  if (!locationsInFlight) {
    locationsInFlight = fetchAllLocations().finally(() => {
      locationsInFlight = undefined;
    });
  }
  const data = await locationsInFlight;
  locationsCache = { data, fetchedAt: Date.now() };
  return data;
}

export async function getCachedMachines(): Promise<VmpayMachine[]> {
  if (isFresh(machinesCache)) return machinesCache!.data;
  if (!machinesInFlight) {
    machinesInFlight = fetchAllMachines().finally(() => {
      machinesInFlight = undefined;
    });
  }
  const data = await machinesInFlight;
  machinesCache = { data, fetchedAt: Date.now() };
  return data;
}
