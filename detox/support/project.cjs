const { createRequire } = require('node:module');
const { require: loadTypeScript } = createRequire(__filename)('tsx/cjs/api');

/** @param {string} id */
function projectModule(id) {
  return loadTypeScript(require.resolve(id), __filename);
}

module.exports = { projectModule };
