/**
 * tokens-overflow.test.ts
 *
 * Guard: tokens.css must NOT contain overflow:hidden on html or body.
 *
 * Scrollbar suppression is a test-harness concern, not a product CSS concern.
 * The correct fix is to pass --hide-scrollbars to headless Chrome in the
 * capture scripts. Adding overflow:hidden to product CSS is the wrong layer.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tokensPath = path.join(dir, "tokens.css");

function readTokens(): string {
  return fs.readFileSync(tokensPath, "utf8");
}

test("tokens.css html/body rule must NOT contain overflow:hidden (harness concern, not product CSS)", () => {
  const css = readTokens();
  // overflow:hidden on html or body must not appear unconditionally in product CSS.
  // (It is fine inside a media query or scoped selector, but not on the bare html/body reset.)
  const hasOverflowHidden =
    /html[\s\S]{0,200}overflow\s*:\s*hidden/.test(css) ||
    /body[\s\S]{0,200}overflow\s*:\s*hidden/.test(css) ||
    /html\s*,\s*body[\s\S]{0,200}overflow\s*:\s*hidden/.test(css) ||
    /html[\s\S]{0,400}body[\s\S]{0,200}overflow\s*:\s*hidden/.test(css);

  expect(hasOverflowHidden).toBe(false);
});
