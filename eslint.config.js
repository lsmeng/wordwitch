import tseslint from '@typescript-eslint/eslint-plugin';
import tsparser from '@typescript-eslint/parser';

export default [
  {
    ignores: ['dist/**', 'node_modules/**', 'public/assets/**', 'android/**', 'ios/**'],
  },
  {
    files: ['*.config.ts', 'src/**/*.ts', 'tests/**/*.ts', 'scripts/**/*.ts'],
    languageOptions: {
      parser: tsparser,
      parserOptions: { ecmaVersion: 2020, sourceType: 'module' },
    },
    plugins: { '@typescript-eslint': tseslint },
    rules: {
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
    },
  },
  {
    // 架构铁律:引擎层是纯逻辑,禁止 import phaser / 禁止 Math.random()
    files: ['src/engine/**/*.ts'],
    ignores: ['src/engine/**/*.test.ts'],
    rules: {
      'no-restricted-imports': ['error', { paths: [{ name: 'phaser', message: 'src/engine 是纯逻辑层,禁止 import phaser。' }] }],
      'no-restricted-properties': ['error', { object: 'Math', property: 'random', message: '禁止直接用 Math.random();所有随机数走注入的 rng。' }],
    },
  },
];
