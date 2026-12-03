/**
 * Fetch the world's CC0 image textures from Poly Haven and encode them for
 * the page: AVIF at 2048 (high tier) and 1024 (low tier), two maps per set
 * (colour, and greyscale height for bump mapping). Re-run to re-encode.
 *
 *   bun scripts/textures.ts [workdir]
 *
 * Needs `avifenc` and ImageMagick's `magick` on the PATH. Downloads go to a
 * scratch directory (default: a temp dir), never into the repo.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { IMAGE_MAPS, IMAGE_SETS, type ImageMap, type ImageSetName } from "../src/components/scene/images";

/** Which Poly Haven asset each set uses, and why. */
const SOURCES: Record<ImageSetName, { asset: string; why: string }> = {
  sand: { asset: "dense_sand", why: "dry, fine, pale desert sand" },
  sandstone: { asset: "sandstone_blocks_04", why: "weathered pale sandstone under the temple's painted courses and reliefs" },
  granite: { asset: "tiger_rock", why: "dark speckled stone for the seated colossi" },
  tablet: { asset: "worn_rock_natural_01", why: "smooth weathered face for the carved stelae, doors, pillars and partner tablets" },
};

/** Poly Haven map names and source formats for ours (heights are 16-bit PNG). */
const PH_MAP: Record<ImageMap, { name: string; ext: "jpg" | "png" }> = {
  color: { name: "Diffuse", ext: "jpg" },
  height: { name: "Displacement", ext: "png" },
};
const QUALITY: Record<ImageMap, number> = { color: 52, height: 45 };
const SIZES = [2048, 1024] as const;

const work = process.argv[2] ?? join(tmpdir(), "gz-textures");
mkdirSync(work, { recursive: true });

async function run(cmd: string[]) {
  const p = Bun.spawn(cmd, { stdout: "ignore", stderr: "pipe" });
  if ((await p.exited) !== 0) throw new Error(`${cmd[0]} failed: ${await new Response(p.stderr).text()}`);
}

const credits: string[] = [];
for (const set of IMAGE_SETS) {
  const { asset, why } = SOURCES[set];
  const files = (await (await fetch(`https://api.polyhaven.com/files/${asset}`)).json()) as Record<string, Record<string, Record<string, { url: string }>>>;
  const info = (await (await fetch(`https://api.polyhaven.com/info/${asset}`)).json()) as { name: string; authors: Record<string, string> };
  for (const map of IMAGE_MAPS) {
    const { name, ext } = PH_MAP[map];
    const url = files[name]["2k"][ext].url;
    const src = join(work, `${asset}-${map}.${ext}`);
    await Bun.write(src, await fetch(url));
    for (const size of SIZES) {
      const dir = join("public/textures", set, String(size));
      mkdirSync(dir, { recursive: true });
      const png = join(work, `${asset}-${map}-${size}.png`);
      const grey = map === "height" ? ["-colorspace", "gray", "-depth", "8"] : [];
      await run(["magick", src, ...grey, "-resize", `${size}x${size}!`, "-strip", png]);
      const avif = join(dir, `${map}.avif`);
      // Heights are one grey channel (monochrome AVIF).
      const mono = map === "height" ? ["-y", "400"] : [];
      await run(["avifenc", "-q", String(QUALITY[map]), "-s", "4", ...mono, png, avif]);
    }
  }
  credits.push(
    `- \`textures/${set}/\`: [${info.name}](https://polyhaven.com/a/${asset}) by ${Object.keys(info.authors).join(", ")}, ${why}. Licence: CC0.`,
  );
}

writeFileSync(
  "public/textures/LICENSE.md",
  `# Texture credits

Every image texture here comes from [Poly Haven](https://polyhaven.com) and is released under
[CC0](https://creativecommons.org/publicdomain/zero/1.0/): free to use, no attribution required. They are
credited anyway. Each set has a colour map and a greyscale height map, encoded as AVIF at
2048 and 1024 px by \`scripts/textures.ts\`.

${credits.join("\n")}
`,
);
console.log("textures written to public/textures");
