import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  // Build output and local tool state, anywhere in the repo (e.g. cloudflare-worker/dist, cloudflare-worker/.wrangler).
  globalIgnores(['**/dist', '**/.wrangler', 'test-results', 'playwright-report']),
  {
    files: ['**/*.{js,jsx}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs['recommended-latest'],
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
      parserOptions: {
        ecmaVersion: 'latest',
        ecmaFeatures: { jsx: true },
        sourceType: 'module',
      },
    },
    rules: {
      // A leading _ marks a parameter kept on purpose (react-markdown's `node`, dropped from the props it spreads).
      'no-unused-vars': ['error', { varsIgnorePattern: '^[A-Z_]', argsIgnorePattern: '^_' }],
    },
  },
  {
    // Tool configs run in Node, not the browser (Playwright's reads process.env.CI).
    files: ['*.config.js'],
    languageOptions: { globals: globals.node },
  },
])
