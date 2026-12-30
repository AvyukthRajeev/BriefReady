import { LANGUAGES, type LangCode } from '../lib/i18n.ts';

export function LanguageSwitcher({
  lang,
  onChange,
}: {
  lang: LangCode;
  onChange: (next: LangCode) => void;
}) {
  return (
    <label className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-2.5 py-1 text-xs text-slate-200 backdrop-blur-md">
      <span className="sr-only">Select language</span>
      <select
        aria-label="Language"
        value={lang}
        onChange={(e) => onChange(e.target.value as LangCode)}
        className="cursor-pointer bg-transparent text-xs font-medium text-slate-100 focus:outline-none"
      >
        {LANGUAGES.map((l) => (
          <option key={l.code} value={l.code} className="bg-[#12111c] text-white">
            {l.native}
          </option>
        ))}
      </select>
    </label>
  );
}
