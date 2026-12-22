import { defineConfig } from "eslint/config";
import root from "../../eslint.config.mjs";

export default defineConfig([
  ...root,
  {
    rules: {
      "@next/next/no-html-link-for-pages": "off",
    },
  },
]);
