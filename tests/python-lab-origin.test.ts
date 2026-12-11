import assert from "node:assert/strict";
import test from "node:test";
import { GET } from "../src/app/api/learning-labs/runtime/route";
import { PYTHON_LAB_VERSION, pythonLabAssetBase } from "../src/lib/python-lab-runtime";

test("the deployed runner and its CSP use the public HTTPS address without the internal port", async () => {
  const request = new Request("http://127.0.0.1:10000/api/learning-labs/runtime", {
    headers: { host: "growth.example.test", "x-forwarded-proto": "https" },
  });
  const base = `https://growth.example.test/api/learning-labs/python/${PYTHON_LAB_VERSION}/`;
  const response = GET(request);
  assert.ok((await response.text()).includes(JSON.stringify(base)));
  assert.ok(response.headers.get("content-security-policy")?.includes(`connect-src ${base};`));
  assert.match(response.headers.get("content-security-policy") ?? "", /sandbox allow-scripts/);
});

test("the runtime preserves an explicit external test port and rejects a malformed authority", () => {
  assert.equal(new URL(pythonLabAssetBase(new Request("http://localhost:10000", { headers: { host: "localhost:3000" } }))).port, "3000");
  assert.equal(new URL(pythonLabAssetBase(new Request("https://growth.example.test", { headers: { host: "other.example.test/path" } }))).host, "growth.example.test");
});
