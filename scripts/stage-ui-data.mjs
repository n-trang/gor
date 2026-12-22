import { mkdir, copyFile } from "node:fs/promises";
import { resolve } from "node:path";

const sourceDirectory = resolve("data");
const outputDirectory = resolve("public/data");
const files = [
  "harry-styles-setlists.json",
  "harry-styles-media-discovery.json",
  "harry-styles-media.json",
];

await mkdir(outputDirectory, { recursive: true });

for (const file of files) {
  await copyFile(resolve(sourceDirectory, file), resolve(outputDirectory, file));
}

console.log(`Staged ${files.length} archive data files.`);
