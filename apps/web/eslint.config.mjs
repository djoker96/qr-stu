import coreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const eslintConfig = [
  ...coreWebVitals,
  ...nextTypescript,
  {
    rules: {
      // React Compiler rules — disabled: codebase không dùng React Compiler
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/immutability": "off",
      "react-hooks/component-api": "off",
      "react-hooks/static-components": "off",
    },
  },
  { ignores: [".next/**", "node_modules/**", ".ua/**", ".playwright-mcp/**"] },
];

export default eslintConfig;
