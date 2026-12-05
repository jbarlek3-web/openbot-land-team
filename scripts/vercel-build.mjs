import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const schemaPath = "prisma/schema.prisma";
const schema = readFileSync(schemaPath, "utf8");
if (!process.env.DATABASE_URL?.startsWith("postgres")) {
  throw new Error("DATABASE_URL must be a Postgres URL for the Vercel production build");
}
writeFileSync(schemaPath, schema.replace('provider = "sqlite"', 'provider = "postgresql"'));

function run(command, args) {
  execFileSync(command, args, { stdio: "inherit", env: process.env });
}

run("npx", ["prisma", "generate"]);
run("npx", ["prisma", "db", "push", "--skip-generate"]);
run("npx", ["tsx", "prisma/seed.ts"]);
run("npm", ["run", "build"]);
