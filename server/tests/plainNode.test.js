import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";
import { describe, expect, it } from "vitest";

const run = promisify(execFile);

/**
 * Production runs the server with plain Node, while these tests and the
 * browser build go through Vite, which also accepts imports without a file
 * extension. `import … from "./config/business"` in src/data.js (which the
 * server uses too) passed everything here and crashed the server on start, so
 * two deploys never went live. Loading the server the way production does
 * catches any import Node can't resolve.
 */
describe("the server in plain Node", () => {
  it("loads every module it needs", async () => {
    const root = path.resolve(import.meta.dirname, "../..");
    const script = "await import('./server/index.js'); console.log('LOADED'); process.exit(0);";
    const { stdout } = await run(process.execPath, ["--input-type=module", "-e", script], {
      cwd: root,
      env: { ...process.env, NODE_ENV: "test" },
      timeout: 45_000,
    });
    expect(stdout).toContain("LOADED");
  }, 60_000);
});
