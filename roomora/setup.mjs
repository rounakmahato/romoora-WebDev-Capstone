// Roomora one-step setup: node setup.mjs
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync, copyFileSync } from "node:fs";
import { randomBytes } from "node:crypto";

const run = (cmd, opts = {}) => spawnSync(cmd, { stdio: "inherit", shell: true, ...opts }).status === 0;
const step = (n, t) => console.log(`\n=== ${n}. ${t} ===`);
const die = (m) => { console.error(`\nX ${m}`); process.exit(1); };

// 1. Node version (Vite 8 needs 20.19+ or 22.12+)
step(1, "Checking Node.js");
const [maj, min] = process.versions.node.split(".").map(Number);
if (!((maj === 20 && min >= 19) || (maj === 22 && min >= 12) || maj > 22))
  die(`Node ${process.versions.node} is too old. Install Node 22 LTS from https://nodejs.org and run this again.`);
console.log(`Node ${process.versions.node} OK`);

// 2. Install
step(2, "Installing dependencies (a few minutes)");
if (!run("npm install")) die("Root install failed.");
if (!run("npm run setup"))
  die("npm run setup failed. If you saw 'binaries.prisma.sh' or ENOTFOUND, your network/VPN/firewall blocks Prisma's download. Try a different network or mobile hotspot, then run this again.");

// 3. .env
step(3, "Creating server/.env");
if (!existsSync("server/.env")) {
  copyFileSync("server/.env.example", "server/.env");
  const env = readFileSync("server/.env", "utf8").replace(
    "replace-me-with-a-long-random-string", randomBytes(32).toString("hex"));
  writeFileSync("server/.env", env);
  console.log("Created server/.env with a random JWT_SECRET");
} else console.log("server/.env already exists, keeping it");

// 4. Database
step(4, "Starting PostgreSQL");
const hasDocker = spawnSync("docker --version", { shell: true, stdio: "ignore" }).status === 0;
if (hasDocker) {
  if (!run("docker compose up -d")) console.log("Docker could not start the database. Is Docker Desktop open? Otherwise use your own Postgres and edit DATABASE_URL in server/.env");
  console.log("Waiting for the database to accept connections...");
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 8000);
} else {
  console.log("Docker not found. Make sure PostgreSQL is running and DATABASE_URL in server/.env points to it.");
}

// 5. Tables
step(5, "Creating database tables");
if (!run("npm run db:push"))
  die("db:push failed: the database isn't reachable. Start Docker Desktop (or PostgreSQL), check DATABASE_URL in server/.env, then run: npm run db:push && npm run dev");

// 6. Run
step(6, "Starting Roomora -> open http://localhost:5173");
run("npm run dev");
