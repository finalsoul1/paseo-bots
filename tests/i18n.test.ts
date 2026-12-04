import { defineTranslations } from "@getpaseo/plugin/client";
import { describe, expect, it } from "vitest";
import { translate } from "../client/i18n";
import { en, ko } from "../client/i18n/resources";
import type { Resource } from "../client/i18n/types";

function leaves(resource: Resource, prefix = ""): Map<string, string> {
  const result = new Map<string, string>();
  for (const [key, value] of Object.entries(resource)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") result.set(path, value);
    else for (const entry of leaves(value, path)) result.set(...entry);
  }
  return result;
}

const placeholders = (text: string) => [...new Set([...text.matchAll(/{{\s*(\w+)\s*}}/g)].map((match) => match[1]))].sort();
// Korean has a single plural form, so English `_one` variants need no Korean counterpart.
const needsKorean = (key: string) => !/_(zero|one|two|few|many)$/.test(key);

describe("translations", () => {
  const english = leaves(en);
  const korean = leaves(ko);

  it("translates every English message into Korean", () => {
    expect([...english.keys()].filter((key) => needsKorean(key) && !korean.has(key))).toEqual([]);
  });

  it("has no Korean message without an English source", () => {
    expect([...korean.keys()].filter((key) => !english.has(key))).toEqual([]);
  });

  it("gives every English singular a plural form", () => {
    expect([...english.keys()].filter((key) => key.endsWith("_one") && !english.has(key.replace(/_one$/, "_other")))).toEqual([]);
  });

  it("keeps the same placeholders in both languages", () => {
    const mismatched = [...korean].filter(([key, text]) => placeholders(text).join() !== placeholders(english.get(key) ?? "").join());
    expect(mismatched.map(([key]) => key)).toEqual([]);
  });

  // labels.ts hands the same resources to Paseo, which validates them when the plugin loads.
  it("passes the SDK's resource validation", () => {
    expect(() => defineTranslations({ resources: { en, ko } })).not.toThrow();
  });

  it("falls back to English and picks plural forms", () => {
    expect(translate("en", "app.routines.botOption", { name: "Ally", count: 1 })).toBe("Ally · 1 routine");
    expect(translate("en", "app.routines.botOption", { name: "Ally", count: 2 })).toBe("Ally · 2 routines");
    expect(translate("ko-KR", "app.routines.botOption", { name: "Ally", count: 1 })).toBe("Ally · 루틴 1개");
    expect(translate("fr", "app.routines.title")).toBe("Routines");
    expect(translate("ja", "app.routines.botOption", { name: "Ally", count: 1 })).toBe("Ally · 1 routine");
    expect(translate("fr", "app.routines.botOption", { name: "Ally", count: 0 })).toBe("Ally · 0 routines");
  });
});
