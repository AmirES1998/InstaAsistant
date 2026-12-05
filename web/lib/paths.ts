import fs from "fs";
import path from "path";

export function findRoot(): string {
  const cwd = process.cwd();
  if (fs.existsSync(path.join(cwd, "poc.py"))) return cwd;
  const parent = path.resolve(cwd, "..");
  if (fs.existsSync(path.join(parent, "poc.py"))) return parent;
  return cwd;
}

export const rootDir = findRoot();
export const dbPath = process.env.INSTA_DB || path.join(rootDir, "data", "app.db");
export const mediaDir = process.env.INSTA_MEDIA || path.join(rootDir, "data", "media");
export const receiptDir = process.env.INSTA_RECEIPTS || path.join(path.dirname(dbPath), "receipts");
