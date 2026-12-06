// Thin CommonJS entry shim so `node server.js` works after TypeScript build (e.g. Render start command).
const { createAppServer } = require('./dist/server.js');
module.exports = createAppServer({ listen: true });
