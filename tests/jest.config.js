module.exports = {
  preset: "ts-jest",
  testEnvironment: "node",
  roots: ["<rootDir>/src"],
  testMatch: ["**/*.test.ts"],
  moduleNameMapper: {
    "^@ai-personal-assistant/(.*)$": "<rootDir>/../../packages/$1/src",
  },
  collectCoverageFrom: [
    "src/**/*.ts",
    "!**/node_modules/**",
    "!**/dist/**",
  ],
  coverageThresholds: {
    global: {
      branches: 0,
      functions: 0,
      lines: 0,
      statements: 0,
    },
  },
};
