import type { Idea, ScriptResult } from "@/lib/types";

const slug = (s: string) =>
  s
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 50)
    .toLowerCase() || "idea";

export function ideaToMarkdown(i: Idea, script?: ScriptResult | null): string {
  const out: string[] = [`# ${i.title}`];
  const meta = [
    i.platform && `Platform: ${i.platform}`,
    i.score != null && `Opportunity: ${i.score}/10`,
  ].filter(Boolean);
  if (meta.length) out.push(meta.join(" · "));
  if (i.scoreReason) out.push(`## Audience need\n${i.scoreReason}`);
  if (i.trendReason) out.push(`## Trend\n${i.trendReason}`);
  if (i.scriptOutline) out.push(`## Script outline\n${i.scriptOutline}`);
  if (i.titleVariants?.length)
    out.push(`## Title options\n${i.titleVariants.map((t) => `- ${t}`).join("\n")}`);
  if (i.thumbnailConcept)
    out.push(
      `## Thumbnail concept\n${i.thumbnailConcept}${i.thumbnailTextVariants?.length ? `\n\nText options: ${i.thumbnailTextVariants.join(" / ")}` : ""}`,
    );
  if (script) out.push(scriptToMarkdown(script));
  return out.join("\n\n") + "\n";
}

export function scriptToMarkdown(s: ScriptResult): string {
  const parts = [
    `## Full script${s.estimatedSeconds ? ` (~${s.estimatedSeconds}s)` : ""}`,
    `**Hook:** ${s.hook}`,
  ];
  s.sections.forEach((x, n) =>
    parts.push(
      `### ${n + 1}. ${x.heading}\n${x.voiceover}${x.onScreen ? `\n\n_On screen: ${x.onScreen}_` : ""}`,
    ),
  );
  if (s.cta) parts.push(`**CTA:** ${s.cta}`);
  return parts.join("\n\n");
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // clipboard API block ho (http / permissions) toh purana tareeka
    try {
      const t = document.createElement("textarea");
      t.value = text;
      t.style.position = "fixed";
      t.style.opacity = "0";
      document.body.appendChild(t);
      t.select();
      const ok = document.execCommand("copy");
      t.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

export function downloadText(title: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/markdown;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${slug(title)}.md`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
