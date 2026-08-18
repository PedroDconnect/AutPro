import "dotenv/config";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY;
if (!supabaseUrl || !supabaseSecretKey) {
  throw new Error("SUPABASE_URL e SUPABASE_SECRET_KEY precisam estar no .env do backend.");
}
const supabase = createClient(supabaseUrl, supabaseSecretKey);

/**
 * Preenche a gramatura_pacote (ou quantidade por caixa, se unidade='unidade')
 * de um insumo já cadastrado, buscando pelo nome exato do produto.
 *
 * Uso: npx ts-node scripts/update-gramatura.ts "NOME DO INSUMO" 800
 */
async function main() {
  const [, , nomeInsumo, valorTexto] = process.argv;
  if (!nomeInsumo || !valorTexto) {
    console.error('Uso: npx ts-node scripts/update-gramatura.ts "NOME DO INSUMO" <gramatura_pacote>');
    process.exit(1);
  }

  const valor = Number(valorTexto);
  if (!Number.isFinite(valor) || valor <= 0) {
    console.error("gramatura_pacote deve ser um número maior que zero.");
    process.exit(1);
  }

  const { data, error } = await supabase
    .from("insumo")
    .update({ gramatura_pacote: valor })
    .eq("produto", nomeInsumo)
    .select("produto, unidade, gramatura_pacote");

  if (error) {
    console.error("Falha ao atualizar:", error.message);
    process.exit(1);
  }
  if (!data || data.length === 0) {
    console.error(`Nenhum insumo encontrado com produto = "${nomeInsumo}" (tem que ser o nome exato).`);
    process.exit(1);
  }

  console.log(`✔ ${data[0].produto}: gramatura_pacote = ${data[0].gramatura_pacote} ${data[0].unidade}`);
}

main();
