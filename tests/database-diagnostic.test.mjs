import { test } from "node:test";
import assert from "node:assert/strict";
import { databaseDiagnostic } from "../lib/database-diagnostic.ts";

test("database errors expose only allowlisted labels, never connection secrets", () => {
  const secret = "postgresql://admin:secret-password@private-host/db";
  for (const [message, expected] of [
    [`Authentication failed at ${secret}`, "AUTHENTICATION"],
    [`Invalid connection string: ${secret}`, "INVALID_URL"],
    [`Can't reach database server ${secret}`, "UNREACHABLE"],
    [`TLS certificate failure ${secret}`, "TLS"],
    [`prepared statement already exists ${secret}`, "POOLER"],
    [`query engine could not load ${secret}`, "ENGINE"],
    [secret, "UNKNOWN"]
  ]) assert.equal(databaseDiagnostic({ message }), expected);
  assert.equal(databaseDiagnostic({ code: "P1001" }), "P1001");
  assert.equal(databaseDiagnostic({ errorCode: "P1000" }), "P1000");
  assert.equal(databaseDiagnostic({ code: secret }), "UNKNOWN");
  assert.equal(databaseDiagnostic(null), "UNKNOWN");
});
