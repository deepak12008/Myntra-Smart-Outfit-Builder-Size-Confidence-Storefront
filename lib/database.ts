import Database from "better-sqlite3";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { products } from "./products";

type StoreDatabase = InstanceType<typeof Database>;

declare global {
  var outfitDatabase: StoreDatabase | undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function legacyString(value: unknown, field: string): string {
  if (typeof value !== "string") throw new Error(`Legacy store data has an invalid ${field}.`);
  return value;
}

function legacyItems(value: unknown): unknown[] {
  if (!Array.isArray(value)) throw new Error("Legacy store data contains an invalid items list.");
  return value;
}

function getDatabasePath() {
  if (process.env.OUTFIT_DATABASE_PATH) return process.env.OUTFIT_DATABASE_PATH;
  const dataDirectory = process.env.APPDATA
    ? path.join(process.env.APPDATA, "Myntra Style Edit")
    : path.join(os.homedir(), ".myntra-style-edit");
  mkdirSync(dataDirectory, { recursive: true });
  return path.join(dataDirectory, "store.sqlite");
}

function importLegacyJson(database: StoreDatabase) {
  const imported = database.prepare("SELECT value FROM app_metadata WHERE key = ?").get("legacy-json-imported");
  if (imported) return;

  const legacyPath = process.env.OUTFIT_DATA_FILE || path.join(process.cwd(), "data.json");
  if (!existsSync(/*turbopackIgnore: true*/ legacyPath)) return;
  const legacy: unknown = JSON.parse(readFileSync(/*turbopackIgnore: true*/ legacyPath, "utf8"));
  if (!isRecord(legacy)) throw new Error("Legacy store data must be a JSON object.");

  const insertOutfit = database.prepare(`
    INSERT OR IGNORE INTO outfits (id, name, items_json, profile_id, saves, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const insertOrder = database.prepare(`
    INSERT OR IGNORE INTO orders (id, items_json, customer_name, customer_email, total, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const insertFeedback = database.prepare(`
    INSERT OR IGNORE INTO feedback (id, order_id, product_id, size, reason, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const importData = database.transaction(() => {
    for (const value of legacyItems(legacy.outfits ?? [])) {
      if (!isRecord(value)) throw new Error("Legacy store data contains an invalid outfit.");
      const items = legacyItems(value.items).map((item) => legacyString(item, "outfit item"));
      insertOutfit.run(
        legacyString(value.id, "outfit ID"),
        typeof value.name === "string" ? value.name : "My look",
        JSON.stringify(items),
        legacyString(value.profileId, "outfit profile"),
        typeof value.saves === "number" ? value.saves : 1,
        legacyString(value.createdAt, "outfit date"),
      );
    }

    for (const value of legacyItems(legacy.orders ?? [])) {
      if (!isRecord(value) || !isRecord(value.customer)) throw new Error("Legacy store data contains an invalid order.");
      insertOrder.run(
        legacyString(value.id, "order ID"),
        JSON.stringify(legacyItems(value.items)),
        legacyString(value.customer.name, "customer name"),
        legacyString(value.customer.email, "customer email"),
        typeof value.total === "number" ? value.total : 0,
        legacyString(value.createdAt, "order date"),
      );
    }

    for (const value of legacyItems(legacy.feedback ?? [])) {
      if (!isRecord(value)) throw new Error("Legacy store data contains invalid feedback.");
      insertFeedback.run(
        legacyString(value.id, "feedback ID"),
        legacyString(value.orderId, "feedback order ID"),
        legacyString(value.productId, "feedback product ID"),
        legacyString(value.size, "feedback size"),
        legacyString(value.reason, "feedback reason"),
        legacyString(value.createdAt, "feedback date"),
      );
    }

    database.prepare("INSERT INTO app_metadata (key, value) VALUES (?, ?)").run("legacy-json-imported", "true");
  });
  importData();
}

function initializeDatabase(database: StoreDatabase) {
  database.pragma("journal_mode = WAL");
  database.pragma("foreign_keys = ON");
  database.exec(`
    CREATE TABLE IF NOT EXISTS app_metadata (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      brand TEXT NOT NULL,
      category TEXT NOT NULL,
      occasion TEXT NOT NULL,
      price INTEGER NOT NULL,
      sizes_json TEXT NOT NULL,
      color TEXT NOT NULL,
      image TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS outfits (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      items_json TEXT NOT NULL,
      profile_id TEXT NOT NULL,
      saves INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS outfits_profile_id ON outfits(profile_id);
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      items_json TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      total INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS feedback (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL REFERENCES orders(id),
      product_id TEXT NOT NULL,
      size TEXT NOT NULL,
      reason TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  const insertProduct = database.prepare(`
    INSERT INTO products (id, name, brand, category, occasion, price, sizes_json, color, image)
    VALUES (@id, @name, @brand, @category, @occasion, @price, @sizes, @color, @image)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      brand = excluded.brand,
      category = excluded.category,
      occasion = excluded.occasion,
      price = excluded.price,
      sizes_json = excluded.sizes_json,
      color = excluded.color,
      image = excluded.image
  `);
  database.transaction(() => {
    for (const product of products) {
      insertProduct.run({
        id: product.id,
        name: product.name,
        brand: product.brand,
        category: product.category,
        occasion: product.occasion,
        price: product.price,
        sizes: JSON.stringify(product.sizes),
        color: product.color,
        image: product.image,
      });
    }
  })();

  importLegacyJson(database);
}

function ensureComplaintTable(database: StoreDatabase) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS complaints (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL REFERENCES products(id),
      size_issue TEXT NOT NULL CHECK(size_issue IN ('Too small', 'Too large', 'Other')),
      comment TEXT NOT NULL CHECK(length(comment) BETWEEN 5 AND 1000),
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS complaints_product_id ON complaints(product_id);
  `);
}

export const db = globalThis.outfitDatabase ?? new Database(getDatabasePath());
if (!globalThis.outfitDatabase) {
  initializeDatabase(db);
  globalThis.outfitDatabase = db;
}
ensureComplaintTable(db);
