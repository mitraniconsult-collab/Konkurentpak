import {test} from 'node:test';
import assert from 'node:assert/strict';
import {prismaDatabaseUrl} from '../lib/database-url.ts';
test('Prisma transaction pooler settings preserve credentials, database and TLS options',()=>{
  const original='postgresql://postgres.project:fake%40password@aws-1-eu-central-1.pooler.supabase.com:6543/postgres?sslmode=require';
  const result=new URL(prismaDatabaseUrl(original));
  assert.equal(result.username,'postgres.project');assert.equal(result.password,'fake%40password');assert.equal(result.pathname,'/postgres');assert.equal(result.searchParams.get('sslmode'),'require');assert.equal(result.searchParams.get('pgbouncer'),'true');assert.equal(result.searchParams.get('connection_limit'),'1');
});
test('runtime connection defaults do not alter session/direct connections or explicit pool sizing',()=>{
  const direct='postgresql://postgres:fake@db.project.supabase.co:5432/postgres';assert.equal(prismaDatabaseUrl(direct),direct);
  const session='postgresql://postgres.project:fake@aws-1-eu-central-1.pooler.supabase.com:5432/postgres';assert.equal(prismaDatabaseUrl(session),session);
  const configured=new URL(prismaDatabaseUrl('postgresql://postgres.project:fake@aws-1-eu-central-1.pooler.supabase.com:6543/postgres?connection_limit=3&connect_timeout=30'));
  assert.equal(configured.searchParams.get('connection_limit'),'3');assert.equal(configured.searchParams.get('connect_timeout'),'30');assert.equal(prismaDatabaseUrl(undefined),undefined);
});
