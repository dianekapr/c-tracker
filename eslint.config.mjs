import js from '@eslint/js';
import nextCoreWebVitals from 'eslint-config-next/core-web-vitals';
import globals from 'globals';

const config = [
  { ignores: ['**/node_modules/**', '**/.next/**', '**/next-env.d.ts'] },
  js.configs.recommended,
  ...nextCoreWebVitals.map((entry) => ({
    ...entry,
    files: ['client/**/*.{js,mjs}'],
    settings: { ...entry.settings, next: { rootDir: 'client/' } },
  })),
  {
    files: ['{server,worker,shared,prisma,infrastructure}/**/*.js', '*.mjs', 'client/*.mjs'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['**/*.{js,mjs}'],
    rules: { 'no-unused-vars': ['error', { argsIgnorePattern: '^next$' }] },
  },
];

export default config;
