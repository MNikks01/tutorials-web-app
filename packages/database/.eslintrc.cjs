module.exports = {
  root: true,
  extends: [require.resolve('@docshub/config/eslint/base')],
  ignorePatterns: ['prisma/seed.ts'],
}
