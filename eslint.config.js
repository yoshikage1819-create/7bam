const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['archive/**', 'dist/**', 'dist-web/**', '.tmp/**', 'supabase/functions/**'],
  },
]);
