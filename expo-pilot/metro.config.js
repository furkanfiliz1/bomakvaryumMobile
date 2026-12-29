const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
// The pilot imports pure business rules and types from the mobile repo.
config.watchFolders = [path.join(__dirname, '../src/v2')];
config.resolver.nodeModulesPaths = [path.join(__dirname, 'node_modules')];
module.exports = config;
