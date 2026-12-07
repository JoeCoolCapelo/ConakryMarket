module.exports = {
  testEnvironment: 'node',
  setupFiles: ['<rootDir>/tests/setup-env.js'],
  globalSetup: '<rootDir>/tests/global-setup.js',
  testMatch: ['<rootDir>/tests/**/*.test.js'],
  // resetDb (TRUNCATE) prend ~2 s sur Postgres Docker/Windows avec des pointes > 5 s : le délai
  // par défaut (5 s) provoquait des hooks expirés puis des resetDb concurrents.
  testTimeout: 30000,
};
