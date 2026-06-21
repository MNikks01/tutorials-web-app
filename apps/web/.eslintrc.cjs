// require.resolve() honors the package "exports" map (ESLint's own extends resolver
// does not under pnpm), yielding an absolute path ESLint can load.
module.exports = {
  root: true,
  extends: [require.resolve('@docshub/config/eslint/next')],
}
