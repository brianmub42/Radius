const fs = require('fs');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

if (Array.isArray(config.watchFolders)) {
  config.watchFolders = config.watchFolders.filter((folder) => {
    try {
      return fs.existsSync(folder);
    } catch {
      return false;
    }
  });
}

module.exports = config;
