'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { readPreviewConfig, configPathFor } = require('../lib/preview-config');

/**
 * lib/preview-config.js's isInsideRoot resolves the given templateRoot via
 * fs.realpathSync once and rebases the bundleDir target onto that already-
 * resolved root, instead of realpath-ing both sides independently. Exercising
 * the bug this guards against requires templateRoot to sit behind a symlink
 * *and* the configured bundleDir to point at something that doesn't exist yet
 * (the fallback path in realpathOrResolve). os.tmpdir() itself is such a
 * symlink on macOS (/var -> /private/var), but relying on that isn't portable
 * to every CI environment, so this test builds its own symlink instead.
 */
let container;
let tempReal;
let tempLink;

test.before(() => {
  container = fs.mkdtempSync(path.join(os.tmpdir(), 'payment-mocker-preview-config-'));
  tempReal = path.join(container, 'real-template');
  fs.mkdirSync(tempReal, { recursive: true });
  tempLink = path.join(container, 'template-via-symlink');
  fs.symlinkSync(tempReal, tempLink, 'dir');
});

test.after(() => {
  fs.rmSync(container, { recursive: true, force: true });
});

test('readPreviewConfig: a not-yet-existing bundleDir under a symlinked templateRoot is correctly recognized as contained', () => {
  const configPath = configPathFor(tempLink);
  fs.writeFileSync(configPath, JSON.stringify({ bundleDir: 'missing-bundle', defaultLocale: 'pt-BR' }));

  // Before the fix, this incorrectly threw the generic containment error
  // ("bundleDir must stay inside template/"): the non-existent bundleDir
  // target fell back to an unresolved (still symlink-containing) path while
  // the root had already been realpath'd through the symlink, so their
  // prefixes never matched even though the bundleDir is legitimately inside
  // templateRoot. The fix must let this reach the *real* failure instead —
  // no i18n file matching defaultLocale, since `missing-bundle` doesn't
  // exist on disk at all.
  assert.throws(() => readPreviewConfig(tempLink), /defaultLocale has no matching i18n-pt-BR\.json/);
});

test('readPreviewConfig: a bundleDir that is itself a symlink pointing outside templateRoot is rejected', () => {
  // The lexical rebase in isInsideRoot only protects against templateRoot
  // sitting under a symlinked ancestor — it never follows bundleDir itself.
  // Before the fix, a bundleDir symlink pointing outside templateRoot would
  // still lexically rebase to somewhere under the resolved root and pass,
  // even though the files it actually reads from live elsewhere on disk.
  const outsideTarget = path.join(container, 'outside-target');
  fs.mkdirSync(outsideTarget, { recursive: true });
  fs.writeFileSync(path.join(outsideTarget, 'i18n-pt-BR.json'), '{}');
  fs.symlinkSync(outsideTarget, path.join(tempReal, 'linked-bundle'), 'dir');

  const configPath = configPathFor(tempLink);
  fs.writeFileSync(configPath, JSON.stringify({ bundleDir: 'linked-bundle', defaultLocale: 'pt-BR' }));

  assert.throws(() => readPreviewConfig(tempLink), /bundleDir must stay inside template\//);
});

test('readPreviewConfig: a bundleDir that actually escapes a symlinked templateRoot is still rejected', () => {
  const configPath = configPathFor(tempLink);
  fs.writeFileSync(configPath, JSON.stringify({ bundleDir: '../escaped-bundle', defaultLocale: 'pt-BR' }));

  // Confirms the fix didn't just relax containment across the board: a
  // bundleDir that genuinely resolves outside templateRoot (symlinked or
  // not) must still be rejected.
  assert.throws(() => readPreviewConfig(tempLink), /bundleDir must stay inside template\//);
});

function writeConfig(themeTokens) {
  fs.writeFileSync(
    configPathFor(tempLink),
    JSON.stringify({ bundleDir: 'missing-bundle', defaultLocale: 'pt-BR', themeTokens })
  );
}

test('readPreviewConfig: an unknown themeTokens name is reported instead of silently ignored', () => {
  // buildThemeTokenStyle ignores unknown names, which is right at runtime where
  // values arrive from a merchant's stylesheet. In a config file a partner typed
  // by hand, a silently ignored token looks exactly like a broken feature, so
  // the preview names the mistake and lists what it does accept.
  writeConfig({ '--checkout-font-familly': 'Roboto, sans-serif' });
  assert.throws(
    () => readPreviewConfig(tempLink),
    /themeTokens has unknown token --checkout-font-familly\. Supported: --checkout-font-family, --checkout-border-radius\./
  );
});

test('readPreviewConfig: themeTokens must be an object of strings', () => {
  writeConfig('--checkout-font-family: Roboto');
  assert.throws(() => readPreviewConfig(tempLink), /themeTokens must be an object/);

  writeConfig(['--checkout-font-family']);
  assert.throws(() => readPreviewConfig(tempLink), /themeTokens must be an object/);

  writeConfig({ '--checkout-border-radius': 8 });
  assert.throws(() => readPreviewConfig(tempLink), /themeTokens values must be strings/);
});

test('readPreviewConfig: valid themeTokens pass the config gate and leave validation to the sanitizers', () => {
  // Reaching the (unrelated) missing-i18n error proves themeTokens was accepted.
  // Shape is all this gate checks — whether a VALUE is safe to interpolate is
  // buildThemeTokenStyle's job, and it drops per token rather than throwing.
  writeConfig({ '--checkout-font-family': 'Georgia, serif', '--checkout-border-radius': '12px' });
  assert.throws(() => readPreviewConfig(tempLink), /defaultLocale has no matching i18n-pt-BR\.json/);
});

function writeCountryConfig(storeCountry) {
  fs.writeFileSync(
    path.join(tempReal, 'preview.config.json'),
    JSON.stringify({ bundleDir: 'missing-bundle', defaultLocale: 'pt-BR', storeCountry })
  );
}

test('readPreviewConfig: storeCountry is optional and accepts three uppercase letters', () => {
  // Reaching the (unrelated) missing-i18n error proves the value was accepted.
  for (const value of [undefined, 'COL', 'BRA']) {
    writeCountryConfig(value);
    assert.throws(() => readPreviewConfig(tempLink), /no matching i18n-pt-BR\.json/);
  }
});

test('readPreviewConfig: a malformed storeCountry is reported', () => {
  for (const value of ['col', 'CO', '', ' COL ', null, 1]) {
    writeCountryConfig(value);
    assert.throws(() => readPreviewConfig(tempLink), /storeCountry must be three uppercase letters/);
  }
});
