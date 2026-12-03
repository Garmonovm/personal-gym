// data/exercises.json is the single source of truth; the site serves a copy at /exercises.json.
import { copyFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const from = fileURLToPath(new URL("../../data/exercises.json", import.meta.url));
const to = fileURLToPath(new URL("../public/exercises.json", import.meta.url));
copyFileSync(from, to);
console.log("catalog copied to public/exercises.json");
