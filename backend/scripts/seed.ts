import "dotenv/config";
import { createClient } from "@supabase/supabase-js";
import rawData from "./seed-data-raw.json";

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY;
if (!supabaseUrl || !supabaseSecretKey) {
  throw new Error("SUPABASE_URL e SUPABASE_SECRET_KEY precisam estar no .env do backend.");
}
const supabase = createClient(supabaseUrl, supabaseSecretKey);

// O documento de origem veio com a acentuação corrompida (mojibake) nos
// nomes de insumo — aqui dentro é seguro corrigir porque são só nomes de
// exibição nossos, não precisam bater com nada da VMPay (ao contrário dos
// `codigo`, que são preservados exatamente como vieram, de propósito).
const CORRECAO_NOME: Record<string, string> = {
  "AÃÃCAR CRISTAL UNIAO": "AÇÚCAR CRISTAL UNIAO",
  "CAFÃ EM GRÃO AMERICA": "CAFÉ EM GRÃO AMERICA",
  "CAFÃ LIOFILIZADO CAMPINHO": "CAFÉ LIOFILIZADO CAMPINHO",
  "CHÃ DE FRUTAS VERMELHAS": "CHÁ DE FRUTAS VERMELHAS",
  "CHÃ LIMÃO QUALIMAX": "CHÁ LIMÃO QUALIMAX",
  "COPO DESCARTÃVEL 160ML": "COPO DESCARTÁVEL 160ML",
  "MEXEDOR DESCARTÃVEL": "MEXEDOR DESCARTÁVEL",
  "cafÃ© liofilizado illy": "café liofilizado illy",
};

// Paleta, copo, mexedor e sachê são consumidos em unidades inteiras por
// dose, não em gramas — corrigido por pedido explícito do cliente (o
// planograma de origem registrava tudo em "g" por padrão, mesmo para esses
// itens não fracionáveis).
const INSUMOS_EM_UNIDADE = new Set(
  [
    "CAFE CAPPUCCINO CLAS, 3 CORACOES(SACHE)",
    "COPO DESCARTÃVEL 160ML",
    "COPO TRES PAPEL BG 100ML",
    "MEXEDOR DESCARTÃVEL",
    "PALHETAS ITALIANAS",
  ].map(corrigirNome)
);

function corrigirNome(nomeOriginal: string): string {
  return CORRECAO_NOME[nomeOriginal] ?? nomeOriginal;
}

type RawInsumo = { nome: string; unidade: string; marca: string | null; gramatura_pacote: number | null };
type RawVinculo = { codigo: string; insumo: string; gramas_por_dose: number };
type RawData = { insumos: RawInsumo[]; codigos: string[]; vinculos: RawVinculo[] };

const data = rawData as RawData;

async function main() {
  console.log(`Seed: ${data.insumos.length} insumos, ${data.codigos.length} códigos, ${data.vinculos.length} vínculos (dados brutos).`);

  // --- validação de integridade referencial antes de escrever qualquer coisa ---
  const nomesInsumo = new Set(data.insumos.map((i) => corrigirNome(i.nome)));
  const codigosValidos = new Set(data.codigos);
  const erros: string[] = [];
  for (const v of data.vinculos) {
    if (!codigosValidos.has(v.codigo)) erros.push(`Vínculo aponta para código inexistente: "${v.codigo}"`);
    if (!nomesInsumo.has(corrigirNome(v.insumo))) erros.push(`Vínculo aponta para insumo inexistente: "${v.insumo}"`);
  }
  if (erros.length > 0) {
    console.error("Falha de validação — nada foi gravado no banco:");
    erros.forEach((e) => console.error(" -", e));
    process.exit(1);
  }
  console.log("Validação de integridade OK.\n");

  // --- 1. insumos (upsert por nome do produto) ---
  const insumosParaGravar = data.insumos.map((i) => {
    const nome = corrigirNome(i.nome);
    return {
      produto: nome,
      marca: i.marca,
      unidade: INSUMOS_EM_UNIDADE.has(nome) ? "unidade" : "g",
      gramatura_pacote: i.gramatura_pacote,
    };
  });

  const { data: insumosGravados, error: erroInsumos } = await supabase
    .from("insumo")
    .upsert(insumosParaGravar, { onConflict: "produto" })
    .select("id, produto");
  if (erroInsumos) throw new Error(`Falha ao gravar insumos: ${erroInsumos.message}`);
  console.log(`✔ ${insumosGravados.length} insumos gravados (upsert por produto).`);

  const insumoIdPorNome = new Map(insumosGravados.map((i) => [i.produto, i.id]));

  // --- 2. códigos (upsert por texto do código, preservado exatamente como veio) ---
  const codigosParaGravar = data.codigos.map((codigo) => ({ codigo }));
  const { data: codigosGravados, error: erroCodigos } = await supabase
    .from("codigo")
    .upsert(codigosParaGravar, { onConflict: "codigo" })
    .select("id, codigo");
  if (erroCodigos) throw new Error(`Falha ao gravar códigos: ${erroCodigos.message}`);
  console.log(`✔ ${codigosGravados.length} códigos gravados (upsert por codigo).`);

  const codigoIdPorTexto = new Map(codigosGravados.map((c) => [c.codigo, c.id]));

  // --- 3. vínculos (upsert por codigo_id + insumo_id) ---
  const vinculosParaGravar = data.vinculos.map((v) => {
    const nomeInsumo = corrigirNome(v.insumo);
    const emUnidade = INSUMOS_EM_UNIDADE.has(nomeInsumo);
    return {
      codigo_id: codigoIdPorTexto.get(v.codigo),
      insumo_id: insumoIdPorNome.get(nomeInsumo),
      // paleta/copo/mexedor/sachê: sempre 1 unidade por dose, independente
      // do valor em gramas que veio do planograma de origem.
      gramas_por_dose: emUnidade ? 1 : v.gramas_por_dose,
    };
  });

  const { data: vinculosGravados, error: erroVinculos } = await supabase
    .from("codigo_insumo_vinculo")
    .upsert(vinculosParaGravar, { onConflict: "codigo_id,insumo_id" })
    .select("id");
  if (erroVinculos) throw new Error(`Falha ao gravar vínculos: ${erroVinculos.message}`);
  console.log(`✔ ${vinculosGravados.length} vínculos gravados (upsert por codigo_id+insumo_id).`);

  // --- resumo final ---
  const codigosComVinculo = new Set(data.vinculos.map((v) => v.codigo));
  const codigosSemVinculo = data.codigos.filter((c) => !codigosComVinculo.has(c));
  console.log(`\nCódigos sem nenhum insumo vinculado (esperado, ex: água quente): ${codigosSemVinculo.length}`);
  codigosSemVinculo.forEach((c) => console.log("  -", c));

  const pendentesGramatura = insumosParaGravar.filter((i) => i.gramatura_pacote === null);
  console.log(`\nInsumos com gramatura_pacote pendente de preenchimento: ${pendentesGramatura.length}/${insumosParaGravar.length}`);
  pendentesGramatura.forEach((i) => console.log(`  - [${i.unidade}] ${i.produto}`));

  console.log("\nSeed concluído.");
}

main().catch((error) => {
  console.error("Seed falhou:", error);
  process.exit(1);
});
