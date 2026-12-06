"use client";

import { useState } from "react";
import { Globe } from "lucide-react";
import { faviconUrl } from "@/components/generate/analysisClient";

/** The site's favicon in a small hairline tile; falls back to a globe. */
export function SiteFavicon({
  domain,
  className = "size-9",
}: {
  domain: string;
  className?: string;
}) {
  const [failedFor, setFailedFor] = useState<string | null>(null);
  const failed = failedFor === domain;

  return (
    <span
      aria-hidden
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-surface shadow-(--shadow-soft) ${className}`}
    >
      {failed || !domain ? (
        <Globe className="size-4 text-muted-foreground" strokeWidth={1.75} />
      ) : (
        // A 64px remote icon — next/image would need a remote pattern for no gain.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={faviconUrl(domain)}
          alt=""
          width={20}
          height={20}
          loading="lazy"
          referrerPolicy="no-referrer"
          className="size-[55%] object-contain"
          onError={() => setFailedFor(domain)}
        />
      )}
    </span>
  );
}
