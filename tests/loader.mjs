import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if ((specifier.startsWith('./') || specifier.startsWith('../')) && context.parentURL) {
      if (specifier.endsWith('.js')) {
        const jsCandidate = new URL(specifier, context.parentURL);
        if (!existsSync(fileURLToPath(jsCandidate))) {
          const tsCandidate = new URL(specifier.replace(/\.js$/, '.ts'), context.parentURL);
          if (existsSync(fileURLToPath(tsCandidate))) {
            return nextResolve(tsCandidate.href, context);
          }
        }
      } else if (!/\.(ts|mts|cts|js|mjs|cjs|json)$/.test(specifier)) {
        const candidate = new URL(`${specifier}.ts`, context.parentURL);
        if (existsSync(fileURLToPath(candidate))) {
          return nextResolve(candidate.href, context);
        }
      }
    }
    return nextResolve(specifier, context);
  },
});
