import js from '@eslint/js';
import hooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['.next/**', 'coverage/**', 'next-env.d.ts', '*.mjs'] },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  { languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } } },
  { files: ['src/**/*.tsx', 'src/ui/**/*.ts'], ...hooks.configs.flat['recommended-latest'] },
  {
    // The engine is pure: no input or output, no clock, no chance of its own.
    files: ['src/engine/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', { patterns: ['node:*', '**/server/**', '**/content/**', '**/ui/**', 'next*', 'react*'] }],
      'no-restricted-properties': ['error', { object: 'Math', property: 'random', message: 'use the seeded rng' }, { object: 'Date', property: 'now', message: 'pass the time in' }],
    },
  },
  { files: ['scripts/**', 'tests/**'], rules: { '@typescript-eslint/restrict-template-expressions': 'off', '@typescript-eslint/no-non-null-assertion': 'off' } },
);
