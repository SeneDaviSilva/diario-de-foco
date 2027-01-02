import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");
const outputPath = path.join(projectRoot, "src", "types", "database.generated.ts");

const result = spawnSync(
  "npx",
  ["supabase", "gen", "types", "typescript", "--remote"],
  {
    cwd: projectRoot,
    encoding: "utf8",
    shell: process.platform === "win32",
    stdio: ["inherit", "pipe", "inherit"],
  },
);

if (result.error) {
  console.error("Erro ao executar Supabase CLI:", result.error.message);
  process.exit(1);
}

if (result.status !== 0) {
  console.error(
    `Falha ao gerar tipos do Supabase (código ${result.status ?? "desconhecido"}).`,
  );
  process.exit(result.status ?? 1);
}

const output = result.stdout ?? "";
if (!output.includes("export type Database =")) {
  console.error(
    "A saída do Supabase CLI não contém 'export type Database ='. O arquivo existente foi preservado.",
  );
  process.exit(1);
}

writeFileSync(outputPath, output, "utf8");
console.log("Tipos gerados com sucesso em src/types/database.generated.ts (UTF-8).");
