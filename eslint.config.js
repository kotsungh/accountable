import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/',
      '**/dist/',
      '**/coverage/',
      'test-results/',
      'playwright-report/',
      'tmp/',
      '.venv/',
      'docs/',
      'course/',
      'community_contributions/',
      'backend/',
    ],
  },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ['frontend/src/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended, jsxA11y.flatConfigs.recommended],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['scripts/**', 'e2e/**', '.claude/hooks/**', '*.config.{js,ts}', 'frontend/*.config.ts'],
    languageOptions: { globals: globals.node },
  },
  {
    rules: {
      complexity: ['error', 15],
    },
  },
  prettier,
);
