"use client";

import { useEffect, useState } from "react";

export const DEFAULT_LOCALE = "fr-FR";

function localeFromLang(code: string) {
  const lang = code.trim().toLowerCase().replace("_", "-");
  if (!lang) return DEFAULT_LOCALE;
  if (lang === "fr" || lang.startsWith("fr-")) return "fr-FR";
  if (lang === "en" || lang.startsWith("en-")) return "en-GB";
  if (/^[a-z]{2}$/.test(lang)) return `${lang}-${lang.toUpperCase()}`;
  return lang;
}

export function readPageLocale() {
  if (typeof document === "undefined") return DEFAULT_LOCALE;
  const cookie = document.cookie.match(/(?:^|;\s*)googtrans=\/[\w-]+\/([\w-]+)/);
  if (cookie?.[1]) return localeFromLang(cookie[1]);
  const combo = document.querySelector<HTMLSelectElement>(".goog-te-combo");
  if (combo?.value) return localeFromLang(combo.value);
  const lang = document.documentElement.getAttribute("lang") || "fr";
  return localeFromLang(lang);
}

export function formatLongDate(iso: string, locale = DEFAULT_LOCALE) {
  if (!iso) return "";
  const date = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function usePageLocale() {
  const [locale, setLocale] = useState(DEFAULT_LOCALE);

  useEffect(() => {
    const update = () => {
      const next = readPageLocale();
      setLocale(next);
      document.documentElement.lang = next.slice(0, 2);
    };
    update();
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["lang", "class"],
    });
    const onCombo = () => update();
    let comboBound: HTMLSelectElement | null = null;
    const bindCombo = () => {
      const combo = document.querySelector<HTMLSelectElement>(".goog-te-combo");
      if (!combo || combo === comboBound) return;
      comboBound?.removeEventListener("change", onCombo);
      combo.addEventListener("change", onCombo);
      comboBound = combo;
    };
    bindCombo();
    const timer = window.setInterval(() => {
      bindCombo();
      update();
    }, 2000);
    return () => {
      observer.disconnect();
      comboBound?.removeEventListener("change", onCombo);
      window.clearInterval(timer);
    };
  }, []);

  return locale;
}
