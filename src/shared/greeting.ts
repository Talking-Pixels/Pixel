// Which greeting Pixel Helper says, and what its placeholders become. The Platform runs the same rules
// (lib/helper/greeting.ts); this copy draws the preview. Keep the two the same.
//
// Strongest first: a seasonal greeting whose dates include today, then the tool's own greeting, then the
// first-time or returning one. Placeholders: {name} (the person), {helper} (the helper's name), {tool} (where they
// are), {timeofday} (morning, afternoon or evening).
import type { HelperDefaults, Seasonal, ToolId } from "./api.ts";

export const TOOL_NAMES: Record<ToolId, string> = {
  website: "Talking Pixels",
  desktop: "Talking Pixels Studio",
  realmbuilder: "RealmBuilder",
  "2dforge": "2DForge",
  realmhost: "RealmHost",
  realmguard: "RealmGuard",
  codevault: "CodeVault",
  pixeltone: "PixelTone",
};

export const PLACEHOLDERS = ["{name}", "{helper}", "{tool}", "{timeofday}"] as const;

export function timeOfDay(hour: number): "morning" | "afternoon" | "evening" {
  return hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
}

/** MM-DD of a date, in the person's own time. */
const monthDay = (d: Date) => `${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** True when today falls in from..to. A range may run over the new year (12-20 to 01-05). */
export function inSeason(season: Pick<Seasonal, "from" | "to">, now: Date): boolean {
  const today = monthDay(now);
  return season.from <= season.to ? today >= season.from && today <= season.to : today >= season.from || today <= season.to;
}

export function pickGreeting(defaults: Pick<HelperDefaults, "greetings">, at: { tool: ToolId; firstTime: boolean; now: Date }): { text: string; which: string } {
  const g = defaults.greetings;
  const season = g.seasonal.find((s) => s.text.trim() && inSeason(s, at.now));
  if (season) return { text: season.text, which: `the seasonal greeting (${season.label})` };
  const own = g.perTool[at.tool]?.trim();
  if (own) return { text: own, which: `${TOOL_NAMES[at.tool]}'s own greeting` };
  return at.firstTime ? { text: g.firstTime, which: "the first-time greeting" } : { text: g.returning, which: "the returning greeting" };
}

export function fillGreeting(text: string, values: { name: string; helper: string; tool: ToolId; now: Date }): string {
  return text
    .replaceAll("{name}", values.name)
    .replaceAll("{helper}", values.helper)
    .replaceAll("{tool}", TOOL_NAMES[values.tool])
    .replaceAll("{timeofday}", timeOfDay(values.now.getHours()));
}

/** Two MM-DD dates that exist (02-29 allowed). */
export function validMonthDay(value: string): boolean {
  const m = /^(\d{2})-(\d{2})$/.exec(value);
  if (!m) return false;
  const month = Number(m[1]), day = Number(m[2]);
  const days = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return month >= 1 && month <= 12 && day >= 1 && day <= days[month - 1];
}
