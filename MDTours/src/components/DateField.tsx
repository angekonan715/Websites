"use client";

import { formatLongDate, usePageLocale } from "@/lib/pageLocale";

export default function DateField({
  label,
  value,
  onChange,
  min,
  required,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  min?: string;
  required?: boolean;
}) {
  const locale = usePageLocale();
  const shown = value ? formatLongDate(value, locale) : "";

  return (
    <label className="text-sm font-medium text-navy">
      {label}
      <span className="relative mt-1 block">
        <span
          suppressHydrationWarning
          className={`pointer-events-none absolute inset-y-0 left-3 right-10 z-[1] flex items-center text-sm ${
            shown ? "text-navy" : "text-gray-400"
          }`}
        >
          {shown || "Choisir une date"}
        </span>
        <input
          suppressHydrationWarning
          required={required}
          type="date"
          min={min || undefined}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="date-localized w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-gold"
        />
      </span>
    </label>
  );
}
