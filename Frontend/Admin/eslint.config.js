import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'

export default [
  // Node scripts use top-level await (like the User app's PWA scripts), which
  // this ESLint 8 config cannot parse. They are run/tested directly by npm.
  { ignores: ['dist/**', 'scripts/**'] },
  {
    // Without `files`, ESLint 8 only lints .js/.mjs/.cjs: every .jsx page and
    // component was skipped, and `npm run lint` checked only the 38 .js files.
    files: ['**/*.{js,jsx}'],
    languageOptions: {
      globals: { ...globals.browser },
      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': [
        'warn',
        { allowConstantExport: true },
      ],
      'no-unused-vars': ['error', { varsIgnorePattern: '^[A-Z_]' }],
    },
  },
]
