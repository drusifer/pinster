const path = require('node:path');
const { version } = require('./tools/browser.json');

module.exports = {
  cacheDirectory: path.join(__dirname, '.cache', 'puppeteer'),
  chrome: { version },
  'chrome-headless-shell': { skipDownload: true },
};
