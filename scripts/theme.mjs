#!/usr/bin/env node
// Lists the profile themes and switches between them.
//
//   node scripts/theme.mjs              list themes, * marks the active one
//   node scripts/theme.mjs galaxy       check the theme, then set "theme" in profile.config.json
//   node scripts/theme.mjs --snake      print true/false: does the active theme show the snake (CI)
//
// Switching only edits that one value. Push it and the "build profile" workflow
// regenerates every image and README.md in the new theme, and "query my profile"
// re-renders the last query result in it.

import { readFile, writeFile } from 'node:fs/promises';
import { DEFAULT_THEME, availableThemes, loadTheme } from './themes/index.mjs';

const CONFIG = new URL('./profile.config.json', import.meta.url);
const raw = await readFile(CONFIG, 'utf8');
const active = JSON.parse(raw).theme ?? DEFAULT_THEME;
const arg = process.argv[2];

/** First sentence of the comment at the top of a theme's svg.mjs. */
async function describe(name) {
  const src = await readFile(new URL(`./themes/${name}/svg.mjs`, import.meta.url), 'utf8');
  const header = src.match(/^(?:\/\/.*\n)+/)?.[0] ?? '';
  const text = header.replace(/^\/\/ ?/gm, '').replace(/\s+/g, ' ').trim();
  return (text.match(/^.*?\.(?=\s|$)/)?.[0] ?? text).replace(/^"[\w-]+" theme:\s*/, '');
}

if (!arg) {
  const names = await availableThemes();
  const width = Math.max(...names.map((n) => n.length));
  for (const n of names) console.log(`${n === active ? '*' : ' '} ${n.padEnd(width)}  ${await describe(n)}`);
  console.log(`\nSwitch with: node scripts/theme.mjs <name>`);
} else if (arg === '--snake') {
  console.log(String((await loadTheme(active)).USES_SNAKE === true));
} else if (arg.startsWith('-')) {
  console.error(`Unknown option ${arg}`);
  process.exit(1);
} else {
  try {
    await loadTheme(arg);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
  if (arg === active) {
    console.log(`"${arg}" is already the active theme.`);
  } else {
    // replace just the value, so the rest of the file keeps its formatting
    const re = /("theme"\s*:\s*)"[^"]*"/;
    const next = re.test(raw) ? raw.replace(re, `$1"${arg}"`) : raw.replace(/\{/, `{\n  "theme": "${arg}",`);
    await writeFile(CONFIG, next);
    console.log(`Theme switched: ${active} -> ${arg}`);
  }
  console.log(`Preview: node scripts/build.mjs --sample --preview  (then open dist/profile/preview.html)`);
  console.log(`Go live: commit scripts/profile.config.json and push to main.`);
}
