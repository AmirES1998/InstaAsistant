import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest } from "next/server";
import { redirectTarget } from "./middleware.ts";

test("middleware redirect keeps the public host", () => {
  const request = new NextRequest("http://127.0.0.1:3000/login", {
    headers: { host: "techmir.shop", "x-forwarded-proto": "https" },
  });
  assert.equal(redirectTarget(request, "/studio").href, "https://techmir.shop/studio");
});

test("middleware redirect stays on local http", () => {
  const request = new NextRequest("http://localhost:3000/studio");
  assert.equal(redirectTarget(request, "/login").href, "http://localhost:3000/login");
});
