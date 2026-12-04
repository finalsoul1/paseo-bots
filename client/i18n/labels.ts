import { defineTranslations } from "@getpaseo/plugin/client";
import { en, ko } from "./resources";
import type { Resource } from "./types";

/** Labels handed to Paseo (screen titles, sidebar, Command Center), which it re-resolves when the app language changes. */
export const labels = defineTranslations({ resources: { en, ko: ko as Resource } });
