import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

test("application commands do not run the unexpected init bootstrap", () => {
  const { scripts } = JSON.parse(fs.readFileSync("package.json", "utf8"));
  const reviewedCommands = {
    "dev:client": "vite dev --port 5000",
    dev: "NODE_ENV=development tsx server/index.ts",
    build: "tsx script/build.ts",
    start: "NODE_ENV=production node dist/index.cjs",
    check: "tsc",
    "db:push": "drizzle-kit push",
  };
  for (const [name, command] of Object.entries(reviewedCommands)) {
    assert.equal(scripts[name], command);
  }
  for (const [name, command] of Object.entries(scripts)) {
    assert.doesNotMatch(String(command), /\bnode\s+(?:\.\/)?init\b/);
    assert.ok(!/^(?:preinstall|install|postinstall|prepare)$/.test(name), "Review any new install lifecycle hook before allowing it");
  }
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

test("client source does not depend on workspace-only attachments", () => {
  function checkDirectory(directory: string) {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const filename = `${directory}/${entry.name}`;
      if (entry.isDirectory()) {
        checkDirectory(filename);
      } else if (/\.(?:tsx?|jsx?|css)$/.test(entry.name)) {
        assert.doesNotMatch(
          fs.readFileSync(filename, "utf8"),
          /(?:@assets\/|attached_assets\/)/,
          `${filename} must use committed application assets, not workspace attachments`,
        );
      }
    }
  }
  checkDirectory("client/src");
  for (const filename of [
    "client/src/assets/quoteus-logo.png",
    "client/src/assets/home-cover.webp",
  ]) {
    assert.ok(fs.statSync(filename).size > 0, `${filename} must be included in the build`);
  }
});
