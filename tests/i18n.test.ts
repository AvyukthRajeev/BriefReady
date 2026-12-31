import { describe, expect, it } from 'vitest';
import { TRANSLATIONS } from '../src/lib/i18n.js';

describe('i18n translation completeness', () => {
  it('ensures all keys exist and are non-empty in every locale', () => {
    const locales = Object.keys(TRANSLATIONS) as Array<keyof typeof TRANSLATIONS>;
    expect(locales.length).toBeGreaterThanOrEqual(1);
    const baseKeys = Object.keys(TRANSLATIONS.en);
    expect(baseKeys.length).toBeGreaterThan(10);

    for (const locale of locales) {
      const dict = TRANSLATIONS[locale] as unknown as Record<string, unknown>;
      for (const key of baseKeys) {
        expect(typeof dict[key], `${String(locale)}.${key} must be string`).toBe('string');
        expect(
          String(dict[key]).trim().length,
          `${String(locale)}.${key} must be non-empty`,
        ).toBeGreaterThan(0);
      }
    }
  });
});
