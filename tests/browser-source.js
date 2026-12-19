const fs = require('node:fs');
const path = require('node:path');

const source = path.join(__dirname, '..', 'src');
module.exports = fs.readdirSync(source)
  .filter((name) => name.endsWith('.ts'))
  .map((name) => fs.readFileSync(path.join(source, name), 'utf8'))
  .join('\n');
