import { test } from "node:test";
import assert from "node:assert/strict";
import { databaseDiagnostic, databaseConnectionDiagnostic } from "../lib/database-diagnostic.ts";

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


test("connection structure detects placeholder, pooler user and URI fragment mistakes without returning secrets", () => {
  const auth = "https://exampleproject.supabase.co";
  assert.equal(databaseConnectionDiagnostic("postgresql://postgres:[YOUR-PASSWORD]@db.exampleproject.supabase.co/postgres", auth), "PLACEHOLDER_PASSWORD");
  assert.equal(databaseConnectionDiagnostic("postgresql://postgres:secret@aws-1-eu-central-1.pooler.supabase.com/postgres", auth), "POOLER_USERNAME");
  assert.equal(databaseConnectionDiagnostic("postgresql://postgres:secret@db.otherproject.supabase.co/postgres", auth), "WRONG_PROJECT");
  assert.equal(databaseConnectionDiagnostic("postgresql://postgres:secret#bad@db.exampleproject.supabase.co/postgres", auth), "INVALID_URL");
  assert.equal(databaseConnectionDiagnostic("postgresql://postgres:secret@db.exampleproject.supabase.co/postgres#bad", auth), "URL_FRAGMENT");
  assert.equal(databaseConnectionDiagnostic("postgresql://postgres:secret@db.exampleproject.supabase.co/postgres", auth), "STRUCTURE_OK");
  assert.equal(databaseConnectionDiagnostic("postgresql://postgres.exampleproject:secret@aws-1-eu-central-1.pooler.supabase.com:6543/postgres?pgbouncer=true", auth), "STRUCTURE_OK");
});
