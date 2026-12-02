const {getDefaultConfig}=require('expo/metro-config');
const path=require('node:path');
const config=getDefaultConfig(__dirname);
// The website and app have independent lockfiles; only pure contracts are shared.
config.watchFolders=[path.resolve(__dirname,'../shared')];
module.exports=config;
