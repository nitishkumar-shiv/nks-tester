module.exports = {
  preset: '@react-native/jest-preset',
  setupFiles: ['@react-native-async-storage/async-storage/jest'],
  transformIgnorePatterns: [
    'node_modules/(?!(@react-native|react-native|@react-native-firebase|@react-native-async-storage)/)',
  ],
};
