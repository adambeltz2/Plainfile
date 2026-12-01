// For GitHub releases, from CHANGELOG.md.
//   npx tsx scripts/release-notes.ts            notes for the version in package.json
//   npx tsx scripts/release-notes.ts 2.34.0     notes for that version
//   npx tsx scripts/release-notes.ts --after 2.32.0   the versions newer than that one, oldest first, one per line
import { readFileSync } from 'node:fs';
import { changelogSection, changelogVersions, isNewerVersion } from '../src/changelog';

const md = readFileSync('CHANGELOG.md', 'utf8');
const arg = process.argv[2];

if (arg === '--after') {
  const after = process.argv[3] ?? '0.0.0';
  console.log(
    changelogVersions(md)
      .filter((v) => isNewerVersion(v, after))
      .reverse()
      .join('\n'),
  );
} else {
  const version = arg ?? (JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }).version;
  const notes = changelogSection(md, version);
  if (!notes) {
    console.error(`CHANGELOG.md has no entry for ${version}`);
    process.exit(1);
  }
  console.log(`${notes}\n\nSee the [full change log](https://github.com/adambeltz2/tendfile/blob/main/CHANGELOG.md).`);
}
