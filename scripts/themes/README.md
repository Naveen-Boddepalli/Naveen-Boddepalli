# Profile themes

Every folder in here is a complete look for the profile. They all draw the same
live GitHub data; only the design changes.

## Switch the theme

Change one value in `scripts/profile.config.json`:

```json
"theme": "galaxy"
```

or let the CLI do it, after it checks the theme loads:

```bash
node scripts/theme.mjs            # list themes, * marks the active one
node scripts/theme.mjs galaxy     # switch
```

Commit `profile.config.json` and push to `main`. The **build profile**
workflow then regenerates every image and `README.md` in the new theme, and
**query my profile** re-renders the last visitor query in it. Nothing else
needs to change.

Preview a theme locally before switching:

```bash
node scripts/build.mjs --sample --preview --theme galaxy
```

and open `dist/profile/preview.html`.

## Add a theme

Make a folder `scripts/themes/<name>/` (copying `psql/` is the quickest
start). It is picked up automatically: no other file needs editing.

| File | What it is |
| --- | --- |
| `svg.mjs` | The renderers (exports below) |
| `README.template.md` | The profile README, Markdown/HTML plus `{{tokens}}` |
| anything else | Fonts, helpers, data tables: import them from `svg.mjs` |

**Required exports from `svg.mjs`**

| Export | Draws |
| --- | --- |
| `THEMES` | `{ dark, light }` colour tokens; one of them is passed as `t` to every renderer |
| `hero(d, t, cfg)` | The top banner |
| `resultHeader(d, t)`, `resultRow(repo, i, t, now)`, `resultFooter(d, t)` | The pinned projects list |
| `stats(d, t)` | The stats panel |
| `upstreamLog(d, t)` | Pull requests merged into other projects |
| `linkButton(label, t)` | One contact link |
| `queryButton(label, t)`, `queryResult(q, t)` | "Query my profile" buttons and result |
| `footer(d, t, buildMs, files)` | The last-updated line |

**Optional exports**

| Export | Use |
| --- | --- |
| `extras(d, cfg, now)` | `{ imageName: (t) => svg }` for images only this theme has |
| `prepare(d, cfg, now)` | Return `{ dark, light }` tokens adjusted to the data, used instead of `THEMES` |
| `readmeTokens` | `{ name: (args, d, cfg) => string }` adds `{{name}}` to your template |
| `USES_SNAKE` | `true` if the template shows the contribution snake, so CI generates it |

The first line of the comment at the top of `svg.mjs`, in the form
`// "<name>" theme: the profile as ...`, is the description
`node scripts/theme.mjs` shows.

Theme-specific settings go in their own section of `profile.config.json`,
named after the theme (see `matchday`, `wizarding`, `galaxy`), read in the
theme as `cfg.<name>`. Fall back to sensible defaults when it is missing.

**Template tokens** available to every theme:

| Token | Becomes |
| --- | --- |
| `{{img name "alt"}}` | A dark/light picture of a generated image |
| `{{projects "header alt"}}` | One clickable image per pinned repo |
| `{{query "intro"}}` | The query buttons and last result |
| `{{links}}` | The contact links as image buttons |

An unknown token stops the build, so a typo never reaches the profile.

## Check it

```bash
node --test scripts/*.test.mjs
```

`themes.test.mjs` builds every theme folder from sample data and fails if one
leaves a token unfilled, shows an image it never builds, makes an SVG over
100 kB, or loads anything from the network (GitHub's image proxy blocks that).
