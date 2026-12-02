// tsx's scoped module paths must be resolved by Node outside Jest's module registry.
const { createRequire } = process.getBuiltinModule('node:module');
const { require: loadTypeScript } = createRequire(__filename)('tsx/cjs/api');

/** @param {string} id */
function projectModule(id) {
  return loadTypeScript(require.resolve(id), __filename);
}

module.exports = { projectModule };
