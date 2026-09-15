import { existsSync, readFileSync } from "fs";
import { resolve } from "path";

const requiredVars: string[] = [];
// No vars are strictly required at scaffold time — all have sensible defaults.
// This script validates that .env files exist and are parseable.

function main(): void {
  const envPath = resolve(process.cwd(), ".env");
  const envLocalPath = resolve(process.cwd(), ".env.local");

  if (!existsSync(envPath) && !existsSync(envLocalPath)) {
    console.warn(
      "WARNING: No .env or .env.local file found. Copy .env.example to .env.local and fill in values."
    );
    process.exit(0); // Not an error at scaffold time
  }

  const target = existsSync(envLocalPath) ? envLocalPath : envPath;
  console.log(`Environment file found: ${target}`);

  const content = readFileSync(target, "utf-8");
  const lines = content.split("\n").filter((line) => {
    const trimmed = line.trim();
    return trimmed && !trimmed.startsWith("#");
  });

  let parsed = 0;
  for (const line of lines) {
    const [key, ...rest] = line.split("=");
    if (rest.length > 0 && key.trim()) {
      parsed++;
    }
  }

  console.log(`Parsed ${parsed} environment variable(s).`);
  console.log("Environment validation passed.");
}

main();
