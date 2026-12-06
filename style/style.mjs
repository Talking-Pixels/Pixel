// The shared Talking Pixels style: reading it, layering Themes on it, checking a Theme, and writing
// it out as CSS. No dependencies, so each tool can carry a copy and run it offline.
//
// Three layers, each smaller than the last:
//   the default Theme (talking-pixels.style.json)  sets everything
//   a tool's Theme                                 changes what makes it that tool
//   a person's Theme                               changes only what `personal` allows
//
// Colours are named by their job (background, panel, edge, action …), never by how they look.

export const SCHEMA = 1;
const HEX = /^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const REF = /\{([a-z0-9-]+)\}/g;
const NAME = /^[a-z][a-z0-9-]*$/;
const ID = /^[a-z0-9][a-z0-9-]*$/;
const MODES = ["light", "dark"];

/** Pairs that must stay readable: [text job, what it sits on, least contrast]. */
export const READABLE = [
  ["text", "background", 4.5],
  ["text", "panel", 4.5],
  ["text-body", "panel", 4.5],
  ["muted", "panel", 4.5],
  ["on-action", "action", 4.5],
  ["on-action", "action-hover", 4.5],
  ["on-button", "button", 4.5],
  ["on-button", "button-pressed", 4.5],
  ["link", "panel", 4.5],
  ["link", "background", 4.5],
];

/** Groups of sizes and shapes that belong to the default Theme alone. Each value is written under its own name. */
export const FIXED = ["slant", "edges", "space", "type", "sizes", "breakpoints"];
const SAFE = (v) => typeof v === "number" ? Number.isFinite(v) : typeof v === "string" && v.length > 0 && !/[;{}<>]|url\(|expression|@import/i.test(v);

const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

/** Every colour job the default Theme knows, whichever mode sets it. */
export function colourJobs(base) {
  return new Set([...Object.keys(base.colours.both ?? {}), ...MODES.flatMap((m) => Object.keys(base.colours[m] ?? {}))]);
}

/** The colours in force for one mode: `both`, then light, then (for dark) the dark changes on top. */
export function coloursFor(style, mode) {
  const c = style.colours ?? {};
  return mode === "dark" ? { ...c.both, ...c.light, ...c.dark } : { ...c.both, ...c.light };
}

/** A colour's final value, following `{job}` references. Returns null for a loop or a missing job. */
export function resolveColour(colours, job, seen = new Set()) {
  const value = colours[job];
  if (typeof value !== "string" || seen.has(job)) return null;
  const whole = /^\{([a-z0-9-]+)\}$/.exec(value);
  return whole ? resolveColour(colours, whole[1], new Set(seen).add(job)) : value;
}

function channel(v) {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}
function rgba(hex) {
  const h = hex.slice(1);
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).concat(h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1);
}
/** Contrast between two colours, 1 to 21. A see-through text colour is laid over what it sits on first. */
export function contrast(front, back) {
  const b = rgba(back), f = rgba(front);
  const mixed = f.slice(0, 3).map((v, i) => v * f[3] + b[i] * (1 - f[3]));
  const lum = (c) => 0.2126 * channel(c[0]) + 0.7152 * channel(c[1]) + 0.0722 * channel(c[2]);
  const [hi, lo] = [lum(mixed), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Lay a Theme over the style beneath it. Only colours, effects, fonts and extras can be changed by a
 * Theme; shape, layout and motion belong to the default so every tool keeps the same proportions.
 */
export function layer(base, theme) {
  const out = structuredClone(base);
  for (const group of ["colours", "effects"]) {
    for (const mode of ["both", ...MODES]) {
      if (theme[group]?.[mode]) out[group][mode] = { ...out[group][mode], ...theme[group][mode] };
    }
  }
  if (theme.fonts) out.fonts = { ...out.fonts, ...theme.fonts };
  if (theme.extras) out.extras = { ...out.extras, ...theme.extras };
  out.theme = { id: theme.id, name: theme.name, kind: theme.kind };
  return out;
}

/**
 * Check a style or a Theme. Returns a list of problems in plain words; an empty list means it passed.
 * `base` is the default Theme. `kind` is "default", "tool" or "personal".
 */
export function check(input, { base = null, kind = input?.kind ?? "default" } = {}) {
  const problems = [];
  const say = (text) => problems.push(text);
  if (!isObject(input)) return ["This isn't a style file."];
  if (input.schema !== SCHEMA) say(`This file says it is format ${JSON.stringify(input.schema)}. Only format ${SCHEMA} is understood.`);
  if (typeof input.id !== "string" || !ID.test(input.id)) say("The id must be lowercase letters, numbers and hyphens.");
  if (typeof input.name !== "string" || !input.name.trim()) say("It needs a name.");
  if (!["default", "tool", "personal"].includes(kind)) return [...problems, `"${kind}" is not a kind of Theme.`];
  if (kind !== "default" && !base) return [...problems, "A Theme can only be checked against the default Theme."];

  const root = kind === "default" ? input : base;
  if (!isObject(root.colours)) return [...problems, "It has no colours."];
  const known = colourJobs(root);
  const allowed = new Set(root.personal?.colours ?? []);
  const locked = new Set(root.locked?.colours ?? []);

  for (const key of Object.keys(input)) {
    const fine = kind === "default"
      ? ["schema", "id", "name", "version", "kind", "default_mode", "colours", "effects", "fonts", "shape", "layout", "motion", ...FIXED, "levels", "level-values", "personal", "locked", "extras", "notes"]
      : kind === "tool" ? ["schema", "id", "name", "version", "kind", "for", "colours", "effects", "fonts", "extras", "notes"]
      : ["schema", "id", "name", "version", "kind", "colours", "fonts", "level", "notes"];
    if (!fine.includes(key)) say(`"${key}" is not something a ${kind === "default" ? "style file" : kind + " Theme"} can set.`);
  }

  for (const mode of ["both", ...MODES]) {
    for (const [job, value] of Object.entries(input.colours?.[mode] ?? {})) {
      if (!NAME.test(job)) { say(`"${job}" is not a valid colour name.`); continue; }
      if (kind !== "default" && !known.has(job)) say(`"${job}" is not a colour the Talking Pixels style has. Tool-only colours go under "extras".`);
      if (kind === "personal" && locked.has(job)) say(`"${job}" is locked and can't be changed by a Theme.`);
      else if (kind === "personal" && !allowed.has(job)) say(`"${job}" can't be changed by a personal Theme.`);
      if (typeof value !== "string" || !(HEX.test(value) || /^\{[a-z0-9-]+\}$/.test(value))) say(`"${job}" (${mode}) must be a colour like #1a2b3c, or a reference like {edge}.`);
    }
  }
  for (const [name, value] of Object.entries(input.extras ?? {})) {
    if (!NAME.test(name)) say(`"${name}" is not a valid name for a tool's own colour.`);
    if (typeof value !== "string" || /[;{}<>]|url\(|expression|@import/i.test(value)) say(`The tool colour "${name}" has a value that isn't allowed.`);
  }
  for (const mode of ["both", ...MODES]) {
    for (const [name, value] of Object.entries(input.effects?.[mode] ?? {})) {
      if (typeof value !== "string" || /[;<>]|url\(|expression|@import/i.test(value) || /[{}]/.test(value.replace(REF, ""))) say(`The effect "${name}" (${mode}) has a value that isn't allowed.`);
    }
  }

  if (kind === "default") {
    // Sizes, shapes and timings: plain values only, and every name used once.
    const seen = new Set([...known]);
    for (const group of ["shape", "layout", "motion", ...FIXED]) {
      for (const [name, value] of Object.entries(input[group] ?? {})) {
        if (!NAME.test(name)) say(`"${name}" is not a valid name.`);
        if (!SAFE(value)) say(`"${name}" has a value that isn't allowed.`);
        if (FIXED.includes(group) || group === "motion") { if (seen.has(name)) say(`The name "${name}" is used twice.`); seen.add(name); }
      }
    }
    // The levels: each one sets the same names, so a piece never has to ask which level is on.
    const levels = input.levels?.values ?? [], sets = input["level-values"];
    if (sets !== undefined) {
      const first = Object.keys(sets[levels[0]] ?? {}).sort().join(",");
      for (const level of Object.keys(sets)) if (!levels.includes(level)) say(`"${level}" is not one of the levels (${levels.join(", ")}).`);
      for (const level of levels) {
        if (!isObject(sets[level])) { say(`The level "${level}" has no values.`); continue; }
        if (Object.keys(sets[level]).sort().join(",") !== first) say(`The level "${level}" does not set the same names as "${levels[0]}".`);
        for (const [name, value] of Object.entries(sets[level])) {
          if (!NAME.test(name) || !SAFE(value)) say(`"${name}" (${level}) has a value that isn't allowed.`);
          if (seen.has(name)) say(`The name "${name}" is used both as a level value and as something else.`);
        }
      }
    }
  }

  const fonts = new Set(root.fonts?.allowed ?? []);
  for (const slot of ["heading", "body"]) {
    const font = input.fonts?.[slot];
    if (font !== undefined && !fonts.has(font)) say(`"${font}" is not one of the fonts that ship with Talking Pixels (${[...fonts].join(", ")}).`);
  }
  if (kind === "personal" && input.level !== undefined && !(root.levels?.values ?? []).includes(input.level)) say(`The level must be one of ${(root.levels?.values ?? []).join(", ")}.`);
  if (problems.length) return problems;

  // Readable text, in every mode the result has. A Theme is judged on what it produces, not on its own lines.
  const result = kind === "default" ? input : layer(base, input);
  for (const mode of MODES) {
    const colours = coloursFor(result, mode);
    for (const [job, value] of Object.entries(colours)) {
      if (resolveColour(colours, job) === null) say(`"${job}" (${mode}) points at ${value}, which leads nowhere.`);
    }
    for (const [front, back, least] of READABLE) {
      const f = resolveColour(colours, front), b = resolveColour(colours, back);
      if (!f || !b) continue;
      const got = contrast(f, b);
      if (got < least) say(`In ${mode} mode, "${front}" (${f}) is too faint on "${back}" (${b}): ${got.toFixed(2)} to 1, and it needs ${least} to 1.`);
    }
  }
  return problems;
}

const ref = (value, prefix) => String(value).replace(REF, (_, job) => `var(--${prefix}${job})`);
const px = (v) => (typeof v === "number" ? `${v}px` : String(v));

/**
 * The names and values a mode sets, as [name, value] pairs. Every job is written under the shared
 * prefix (`--tp-background`). `aliases` maps a program's older name to a job, so `--surface` keeps
 * working while its code moves over: { surface: "panel" }.
 */
export function declarations(style, mode, { prefix = "tp-", aliases = {}, changesOnly = false } = {}) {
  const c = style.colours ?? {}, e = style.effects ?? {};
  const pick = (g) => (changesOnly ? { ...g[mode] } : { ...g.both, ...g.light, ...(mode === "dark" ? g.dark : {}) });
  const colours = pick(c), effects = pick(e);
  const out = [];
  for (const [job, value] of Object.entries(colours)) out.push([`--${prefix}${job}`, ref(value, prefix)]);
  for (const [name, value] of Object.entries(effects)) out.push([`--${prefix}${name}`, ref(value, prefix)]);
  if (!changesOnly) {
    for (const [name, value] of Object.entries(style.shape ?? {})) out.push([`--${prefix}radius-${name}`.replace("radius-target", "target"), px(value)]);
    for (const [name, value] of Object.entries(style.layout ?? {})) out.push([`--${prefix}${name}`, px(value)]);
    for (const [name, value] of Object.entries(style.motion ?? {})) out.push([`--${prefix}${name}`, String(value)]);
    for (const group of FIXED) for (const [name, value] of Object.entries(style[group] ?? {})) out.push([`--${prefix}${name}`, px(value)]);
    if (style.fonts?.heading) out.push([`--${prefix}font-heading`, JSON.stringify(style.fonts.heading)]);
    if (style.fonts?.body) out.push([`--${prefix}font-body`, JSON.stringify(style.fonts.body)]);
    for (const [name, value] of Object.entries(style.extras ?? {})) out.push([`--${prefix}${name}`, ref(value, prefix)]);
  }
  const set = new Set(out.map(([name]) => name));
  for (const [old, job] of Object.entries(aliases)) {
    if (set.has(`--${prefix}${job}`)) out.push([`--${old}`, `var(--${prefix}${job})`]);
  }
  return out;
}

/** What one level (off, calm, on) sets, as [name, value] pairs. */
export function levelDeclarations(style, level, { prefix = "tp-" } = {}) {
  return Object.entries(style["level-values"]?.[level] ?? {}).map(([name, value]) => [`--${prefix}${name}`, String(value)]);
}

/** A CSS rule from [name, value] pairs. */
export function rule(selector, pairs, extra = []) {
  return `${selector} {\n${[...pairs.map(([n, v]) => `  ${n}: ${v};`), ...extra.map((l) => `  ${l}`)].join("\n")}\n}`;
}

/**
 * What a name finally works out to, given every [name, value] pair in force, following var()
 * references. Used to prove a generated block gives the same values as the hand-written one it replaced.
 */
export function settle(pairs) {
  const map = new Map(pairs);
  const solve = (value, depth = 0) => (depth > 20 ? value : String(value).replace(/var\((--[a-zA-Z0-9-]+)\)/g, (whole, name) => (map.has(name) ? solve(map.get(name), depth + 1) : whole)));
  return new Map([...map].map(([name, value]) => [name, solve(value).trim().toLowerCase()]));
}

/** The [name, value] pairs declared directly inside one CSS rule's braces. */
export function readDeclarations(block) {
  const out = [];
  for (const m of block.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/(--[a-zA-Z0-9-]+)\s*:\s*([^;]+);/g)) out.push([m[1], m[2].trim()]);
  return out;
}
