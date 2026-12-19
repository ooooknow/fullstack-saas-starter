import {
  ERROR_CODE_LIST,
  ERROR_CODES,
  ErrorCodeSchema,
  SessionProbeResponseSchema,
} from "@app/contract";
import { dictionaries } from "@app/i18n";
import { describe, expect, it } from "vitest";

const LOCALES = ["zh", "zh-HK", "en"] as const;

describe("contract error registry", () => {
  it("keeps ERROR_CODES and ERROR_CODE_LIST strictly aligned without duplicates", () => {
    const values = Object.values(ERROR_CODES);
    expect(new Set(values).size).toBe(values.length);
    expect(ERROR_CODE_LIST).toEqual(values);
    for (const code of values) {
      expect(ErrorCodeSchema.parse(code)).toBe(code);
    }
  });

  it("has error.<CODE> translations in all three locales", () => {
    for (const code of Object.values(ERROR_CODES)) {
      for (const locale of LOCALES) {
        const dict = dictionaries[locale] as Record<string, string>;
        expect(dict[`error.${code}`], `${locale} missing error.${code}`).toBeTruthy();
      }
    }
  });

  it("accepts anonymous session probe payloads", () => {
    expect(SessionProbeResponseSchema.parse({ user: null })).toEqual({ user: null });
  });
});
