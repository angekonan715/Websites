"use client";

import { formatLongDate, usePageLocale } from "@/lib/pageLocale";

export default function LocalizedDate({
  iso,
  className,
}: {
  iso: string;
  className?: string;
}) {
  const locale = usePageLocale();
  return (
    <time dateTime={iso} className={className} suppressHydrationWarning>
      {formatLongDate(iso, locale)}
    </time>
  );
}
