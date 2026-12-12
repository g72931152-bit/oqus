import { readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { basename, join, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../models/", import.meta.url));
const GEN_STATUS = new Set(["new", "stable", "archive"]);
const SKIP = new Set(["index.json", "family.json", "generation.json"]);

const slug = s => String(s).toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "");
const pretty = s => String(s).replace(/[-_]+/g, " ").replace(/(^|\s)\p{L}/gu, c => c.toUpperCase());
const warn = (file, text) => console.log(`::warning file=models/${file.split(sep).join("/")}::${text}`);

function read(file) {
  try {
    return JSON.parse(readFileSync(join(root, file), "utf8"));
  } catch (error) {
    warn(file, error.message);
    return null;
  }
}

function walk(dir = "") {
  return readdirSync(join(root, dir), { withFileTypes: true }).flatMap(entry => {
    const rel = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name.startsWith("_") ? [] : walk(rel);
    return entry.name.endsWith(".json") ? [rel] : [];
  });
}

const isModel = file => !basename(file).startsWith("_") && !SKIP.has(basename(file));
const meta = (dir, name) => (dir && existsSync(join(root, dir, name)) ? read(join(dir, name)) || {} : {});

const families = new Map();
let total = 0;

for (const file of walk().filter(isModel)) {
  const m = read(file);
  if (!m) continue;
  if (!m.name) {
    warn(file, "не указано поле name");
    continue;
  }

  const parts = file.split(sep);
  const famDir = parts.length > 1 ? parts[0] : "";
  const genDir = parts.length > 2 ? join(parts[0], parts[1]) : "";
  const fm = meta(famDir, "family.json");
  const gm = meta(genDir, "generation.json");

  const famName = m.family || fm.name || (famDir && pretty(famDir)) || "Модели";
  const genName = m.generation || gm.name || (genDir && pretty(parts[1])) || famName;
  const famId = slug(famName);
  const genId = famName === genName ? famId : slug(`${famName} ${genName}`);

  const size = Number(m.sizeGB);
  const ramIn = Number(m.ram);
  const ram = ramIn > 0 ? ramIn : size > 0 ? Math.ceil(size * 1.2 + 1.5) : 0;
  if (!ram) warn(file, "не указано ни ram, ни sizeGB: совместимость с устройством не проверяется");

  if (!families.has(famId)) families.set(famId, { id: famId, name: famName, blurb: fm.blurb || m.familyBlurb || "", generations: new Map() });
  const family = families.get(famId);
  if (!family.generations.has(genId)) {
    const status = gm.status || m.generationStatus;
    family.generations.set(genId, {
      id: genId,
      name: genName,
      status: GEN_STATUS.has(status) ? status : "stable",
      date: String(gm.date || m.generationDate || ""),
      notes: gm.notes || m.generationNotes || [],
      models: [],
    });
  }

  family.generations.get(genId).models.push({
    name: m.name,
    desc: m.description || m.desc || "",
    params: m.params || "",
    format: m.format || "",
    ...(size > 0 && { sizeGB: size }),
    ram,
    ...(m.url && { url: m.url }),
    ...(m.run && { run: m.run }),
    ...(m.status && { status: m.status }),
  });
  total++;
}

const list = [...families.values()].map(f => ({
  id: f.id,
  name: f.name,
  blurb: f.blurb,
  generations: [...f.generations.values()]
    .map(g => ({ ...g, models: g.models.sort((a, b) => a.ram - b.ram || a.name.localeCompare(b.name)) }))
    .sort((a, b) => b.date.localeCompare(a.date)),
}));

writeFileSync(join(root, "index.json"), JSON.stringify({ families: list }, null, 2) + "\n");
console.log(`models: ${total}, families: ${list.length}`);
