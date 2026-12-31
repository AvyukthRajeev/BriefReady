import { spawnSync } from 'node:child_process';

const hasQaPanda =
  spawnSync(process.platform === 'win32' ? 'where.exe' : 'which', ['qapanda'], {
    stdio: 'ignore',
  }).status === 0;

if (!hasQaPanda) {
  console.log('QA Panda CLI is not installed yet.');
  console.log('');
  console.log('Verified status from https://github.com/gzmagyari/qapanda:');
  console.log('  - `npm install -g qapanda` currently returns 404 on registry.npmjs.org.');
  console.log('  - Official VS Code extension: qapandaapp.qapanda-vscode');
  console.log('    Install via: code --install-extension qapandaapp.qapanda-vscode');
  console.log('  - Required AI backend (choose one):');
  console.log('    1) Codex CLI + ChatGPT subscription: npm install -g @openai/codex && codex login');
  console.log('    2) BYOK API key (OpenAI, Gemini API key, Anthropic, OpenRouter, or local model)');
  console.log('');
  console.log('See QA_TESTING.md for details. No paid services or billing were enabled.');
  process.exit(0);
}

const args = process.argv.slice(2);
const result = spawnSync('qapanda', args.length > 0 ? args : ['doctor'], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
});

process.exit(result.status ?? 1);
