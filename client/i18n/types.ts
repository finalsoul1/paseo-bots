export interface Resource {
  readonly [key: string]: string | Resource;
}

/** A translation of an English resource. Missing keys fall back to English. */
export type Translation<T> = { readonly [K in keyof T]?: T[K] extends string ? string : Translation<T[K]> };

type PluralBase<K extends string> = K extends `${infer Base}_${"zero" | "one" | "two" | "few" | "many" | "other"}` ? Base : never;

/** Dotted paths to every message; plural keys are also addressed by their base name. */
export type MessageKey<T, Prefix extends string = ""> = {
  [K in keyof T & string]: T[K] extends string ? `${Prefix}${K}` | `${Prefix}${PluralBase<K>}` : MessageKey<T[K], `${Prefix}${K}.`>;
}[keyof T & string];

export type MessageParams = { readonly count?: number; readonly [name: string]: string | number | undefined };
