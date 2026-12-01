// Print the logins and stores that scripts/qa-stack.sh seeded, as JSON for QA agents.
// Reads the local QA database only (DATABASE_URL must point at 127.0.0.1).
import { execFileSync } from "node:child_process";

const url = process.env.DATABASE_URL ?? "";
if (!/@(127\.0\.0\.1|localhost)[:/]/.test(url)) {
  console.error("qa-world: DATABASE_URL must be the local QA database");
  process.exit(1);
}

const sql = (query) =>
  JSON.parse(execFileSync("psql", [url, "-Atc", `select coalesce(json_agg(t), '[]') from (${query}) t`]).toString() || "[]");

const password = process.env.SIM_PASSWORD ?? "Simulacao-Pediu-2026";

const merchants = sql(`
  select u.email, s.id as "storeId", s.name as store, s.kind, s."isOpen" as open,
         (select count(*) from pediu_products p where p."storeId" = s.id and coalesce(p.archived::int, 0) = 0) as products
  from pediu_stores s join users u on u.id = s."ownerId"
  where u.email like 'sim-%' order by s.id`);
const couriers = sql(`
  select u.email, c.status, c.availability
  from pediu_courier_profiles c join users u on u.id = c."userId"
  where u.email like 'sim-%' order by c.id`);
const customers = sql(`
  select u.email from users u
  where u.email like 'sim-%-u%' order by u.id limit 6`);

console.log(
  JSON.stringify(
    {
      note: "Local QA data only. Every login below uses the same password.",
      app: "http://localhost:8081",
      api: "http://localhost:3000",
      password,
      admin: { email: "admin@pediu.local", password },
      merchants,
      couriers,
      customers,
    },
    null,
    2,
  ),
);
