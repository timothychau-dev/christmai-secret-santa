import { cp, stat } from "node:fs/promises";
import path from "node:path";

const standaloneDir = path.join(".next", "standalone");
await stat(path.join(standaloneDir, "server.js"));

await cp(path.join(".next", "static"), path.join(standaloneDir, ".next", "static"), {
  recursive: true,
});

let publicCopied = false;
try {
  await stat("public");
  await cp("public", path.join(standaloneDir, "public"), { recursive: true });
  publicCopied = true;
} catch (error) {
  if (!error || typeof error !== "object" || !("code" in error) || error.code !== "ENOENT") throw error;
}

console.log(
  publicCopied
    ? "standalone: copied .next/static and public"
    : "standalone: copied .next/static (no public/ directory)",
);
