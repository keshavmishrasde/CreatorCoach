import { Instagram, Linkedin, Youtube } from "lucide-react";
import type { Platform } from "@/lib/types";
import { cn } from "@/lib/utils";

function XIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.37 5.78L17.75 3Zm-1.08 16.2h1.7L7.4 4.73H5.58L16.67 19.2Z" />
    </svg>
  );
}

const tone: Record<Platform, string> = {
  youtube: "bg-red-50 text-red-600 border-red-100",
  instagram: "bg-primary-soft text-primary border-primary-light",
  x: "bg-stone-100 text-stone-900 border-stone-200",
  linkedin: "bg-sky-50 text-sky-700 border-sky-100",
};

export function PlatformIcon({ platform, className }: { platform: Platform; className?: string }) {
  const c = cn("size-5", className);
  if (platform === "youtube") return <Youtube className={c} aria-hidden />;
  if (platform === "instagram") return <Instagram className={c} aria-hidden />;
  if (platform === "linkedin") return <Linkedin className={c} aria-hidden />;
  return <XIcon className={c} />;
}

export function PlatformBadge({
  platform,
  size = "md",
}: {
  platform: Platform;
  size?: "sm" | "md";
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-xl border",
        tone[platform],
        size === "sm" ? "size-8" : "size-11",
      )}
    >
      <PlatformIcon platform={platform} className={size === "sm" ? "size-4" : "size-5"} />
    </span>
  );
}
