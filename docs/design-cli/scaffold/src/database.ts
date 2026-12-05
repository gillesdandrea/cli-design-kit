import { Database } from "bun:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

export function lazyDatabase(path: string, schema: string): () => Database {
  let database: Database | undefined;
  return () => {
    if (!database) {
      mkdirSync(dirname(path), { recursive: true });
      const opened = new Database(path, { create: true });
      opened.run(schema);
      database = opened;
    }
    return database;
  };
}
