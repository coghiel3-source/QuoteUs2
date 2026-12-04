import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

test("application commands do not run the unexpected init bootstrap", () => {
  const { scripts } = JSON.parse(fs.readFileSync("package.json", "utf8"));
  assert.deepEqual(scripts, {
    "dev:client": "vite dev --port 5000",
    dev: "NODE_ENV=development tsx server/index.ts",
    build: "tsx script/build.ts",
    start: "NODE_ENV=production node dist/index.cjs",
    check: "tsc",
    "db:push": "drizzle-kit push",
  });
  assert.equal(fs.existsSync("init"), false);
});

test("PostCSS configuration has only the reviewed plugin configuration", () => {
  const expected = `export default {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
};`;
  assert.equal(fs.readFileSync("postcss.config.js", "utf8").trim(), expected);
});

test("local environment files stay excluded from Git", () => {
  const rules = fs.readFileSync(".gitignore", "utf8").split(/\r?\n/);
  assert.ok(rules.includes(".env"));
  assert.ok(rules.includes(".env.*"));
});
