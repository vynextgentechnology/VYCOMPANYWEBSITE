import { build } from "esbuild";

async function buildApi() {
  await build({
    entryPoints: ["server/vercel.ts"],
    outfile: "api/_bundle.cjs",
    bundle: true,
    platform: "node",
    target: "node20",
    format: "cjs",
    packages: "external",
    logLevel: "info",
  });
}

buildApi().catch((err) => {
  console.error(err);
  process.exit(1);
});
