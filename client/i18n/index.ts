import type { PluginI18n } from "@getpaseo/plugin/client";
import { useCallback, useSyncExternalStore } from "react";
import { en, ko } from "./resources";
import type { MessageKey, MessageParams, Resource } from "./types";

export type { MessageParams } from "./types";

export type Key = MessageKey<typeof en>;
export type Translate = (key: Key, params?: MessageParams) => string;

const RESOURCES: Readonly<Record<string, Resource>> = { en, ko };

let runtime: PluginI18n | null = null;

export function setI18n(i18n: PluginI18n | null) {
  runtime = i18n;
}

function currentLocale(): string {
  return runtime?.locale ?? "en";
}

/** The language whose messages and plural rules apply: the locale, then its base language. */
function languageFor(locale: string): string {
  const base = locale.split("-")[0]!;
  return Object.hasOwn(RESOURCES, locale) ? locale : Object.hasOwn(RESOURCES, base) ? base : "en";
}

function lookup(resource: Resource, path: string): string | undefined {
  let node: string | Resource | undefined = resource;
  for (const part of path.split(".")) {
    if (typeof node !== "object") return undefined;
    node = node[part];
  }
  return typeof node === "string" ? node : undefined;
}

function interpolate(text: string, params: MessageParams | undefined): string {
  return text.replace(/{{\s*(\w+)\s*}}/g, (match, name: string) => params?.[name] === undefined ? match : String(params[name]));
}

export function translate(locale: string, key: Key, params?: MessageParams): string {
  const count = params?.count;
  for (const language of new Set([languageFor(locale), "en"])) {
    const keys = typeof count === "number" ? [`${key}_${new Intl.PluralRules(language).select(count)}`, `${key}_other`, key] : [key];
    for (const candidate of keys) {
      const text = lookup(RESOURCES[language]!, candidate);
      if (text !== undefined) return interpolate(text, params);
    }
  }
  return key;
}

/** For code outside React. Components use `useT` so a language change re-renders them. */
export function t(key: Key, params?: MessageParams): string {
  return translate(currentLocale(), key, params);
}

// PluginI18n has no subscribe method, but Paseo's runtime object exposes one; without it a
// language change shows up on the next render instead of immediately.
function subscribe(listener: () => void): () => void {
  const source = runtime as (PluginI18n & { subscribe?(listener: () => void): () => void }) | null;
  return source?.subscribe?.(listener) ?? (() => {});
}

export function useT(): Translate {
  const locale = useSyncExternalStore(subscribe, currentLocale, currentLocale);
  return useCallback((key: Key, params?: MessageParams) => translate(locale, key, params), [locale]);
}
