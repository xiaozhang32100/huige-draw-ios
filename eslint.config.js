// Expo SDK 54 / ESLint 9 flat config
const { defineConfig } = require("eslint/config");
const expoConfig = require("eslint-config-expo/flat");

module.exports = defineConfig([
  expoConfig,
  {
    ignores: [
      "dist/*",
      "dist-web/*",
      "dist-check/*",
      "node_modules/*",
      ".expo/*",
      "ios/*",
      "android/*",
      "assets/*",
    ],
  },
  {
    // 必须与 expo 配置里 TypeScript 那层的 files 一致，
    // 否则此处引用 @typescript-eslint 规则时插件未注册会直接报错。
    files: ["**/*.ts", "**/*.tsx"],
    rules: {
      // 存量代码里 any 较多，先作为告警暴露，不阻塞合入
      "@typescript-eslint/no-explicit-any": "warn",
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
]);
