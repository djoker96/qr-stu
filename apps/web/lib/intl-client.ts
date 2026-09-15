"use client";

import { useLocale, useTranslations } from "next-intl";

export type ClientTranslator = (key: string, values?: Record<string, string | number>) => string;

/** Keeps isolated component tests renderable without a NextIntl provider. */
export function useOptionalTranslations(namespace: string): ClientTranslator {
  try {
    return useTranslations(namespace) as ClientTranslator;
  } catch {
    return (key, values) =>
      Object.entries(values ?? {}).reduce((text, [name, value]) => text.replace(`{${name}}`, String(value)), `${namespace}.${key}`);
  }
}

export function useOptionalLocale(): string {
  try {
    return useLocale();
  } catch {
    return "vi";
  }
}
