const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const shared = path.join(__dirname, '../src');
const expo = path.join(__dirname, 'src');
config.watchFolders = [shared];
config.resolver.nodeModulesPaths = [path.join(__dirname, 'node_modules')];

const previous = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, name, platform) => {
  const origin = context.originModulePath;
  if (origin.startsWith(shared + path.sep) && name.startsWith('.')) {
    const requested = path.resolve(path.dirname(origin), name);
    if (
      requested === path.join(shared, 'config/firebase') ||
      requested === path.join(shared, 'v2/config/firebase')
    ) {
      return {
        type: 'sourceFile',
        filePath: path.join(expo, 'features/firebase.ts'),
      };
    }
    if (requested === path.join(shared, 'v2/mobile/ui')) {
      return {
        type: 'sourceFile',
        filePath: path.join(expo, 'components/BusinessFormUI.tsx'),
      };
    }
  }
  if (
    origin.startsWith(shared + path.sep) &&
    /^(react|react-native|firebase|react-native-safe-area-context|react-native-svg)(\/|$)/.test(
      name,
    )
  ) {
    return context.resolveRequest(
      { ...context, originModulePath: path.join(expo, 'features/firebase.ts') },
      name,
      platform,
    );
  }
  return previous
    ? previous(context, name, platform)
    : context.resolveRequest(context, name, platform);
};
module.exports = config;
