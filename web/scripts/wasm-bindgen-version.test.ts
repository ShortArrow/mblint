import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";

const SCRIPT = join(import.meta.dirname, "wasm-bindgen-version.sh").replaceAll("\\", "/");

/** A lockfile in a directory of its own holding a `wasm-bindgen` package at each of `versions`, among packages whose names only begin with it. */
function lockWith(versions: string[]): string {
  const packages = [
    { name: "serde", version: "1.0.229" },
    ...versions.map((version) => ({ name: "wasm-bindgen", version })),
    { name: "wasm-bindgen-macro", version: "0.2.50" },
  ];
  const lock = join(mkdtempSync(join(tmpdir(), "mblint-lock-")), "Cargo.lock");
  writeFileSync(lock, packages.map(({ name, version }) => `[[package]]\nname = "${name}"\nversion = "${version}"\n`).join("\n"));
  return lock.replaceAll("\\", "/");
}

/** The script run on `lock`, or on the repository's lockfile when there is none. */
function versionOf(lock?: string): { status: number | null; stdout: string; stderr: string } {
  const { status, stdout, stderr } = spawnSync("bash", [SCRIPT, ...(lock === undefined ? [] : [lock])], { encoding: "utf8" });
  return { status, stdout, stderr };
}

test("prints the one wasm-bindgen version of the lockfile given", () => {
  expect(versionOf(lockWith(["0.2.99"]))).toEqual({ status: 0, stdout: "0.2.99\n", stderr: "" });
});

test("reads the repository's lockfile when given none", () => {
  const { status, stdout } = versionOf();

  expect(status).toBe(0);
  expect(stdout).toMatch(/^\d+\.\d+\.\d+\n$/);
});

test("fails, saying why, when the lockfile holds no wasm-bindgen", () => {
  const { status, stdout, stderr } = versionOf(lockWith([]));

  expect(status).not.toBe(0);
  expect(stdout).toBe("");
  expect(stderr).toMatch(/no wasm-bindgen/);
});

test("fails, naming the versions, when the lockfile holds more than one wasm-bindgen", () => {
  const { status, stdout, stderr } = versionOf(lockWith(["0.2.98", "0.2.99"]));

  expect(status).not.toBe(0);
  expect(stdout).toBe("");
  expect(stderr).toMatch(/more than one wasm-bindgen/);
  expect(stderr).toContain("0.2.98");
  expect(stderr).toContain("0.2.99");
});
