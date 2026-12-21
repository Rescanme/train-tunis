import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  FORMS_CONTACT,
  FORMS_ARTISTS,
  FORMS_OPPORTUNITIES,
  EXCLUDED_SUMMARY,
} from "../src/data/formsData.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

const payload = {
  version: 3,
  updated_at: new Date().toISOString().slice(0, 10),
  contact: FORMS_CONTACT,
  artists: FORMS_ARTISTS,
  opportunities: FORMS_OPPORTUNITIES,
  excluded: EXCLUDED_SUMMARY,
};

const json = JSON.stringify(payload, null, 2) + "\n";

const publicOut = path.join(rootDir, "public", "forms-data.json");
fs.mkdirSync(path.dirname(publicOut), { recursive: true });
fs.writeFileSync(publicOut, json, "utf8");
console.log("Wrote", publicOut);

const extOut = path.resolve(rootDir, "..", "debo-autofill-ext", "data", "fallback.json");
if (fs.existsSync(path.dirname(extOut))) {
  fs.writeFileSync(extOut, json, "utf8");
  console.log("Wrote", extOut);
}
