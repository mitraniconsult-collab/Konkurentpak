import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {coverSrc, sniffCover, validCoverId} from '../lib/product-media.ts';

test('cover upload accepts only supported image signatures', async () => {
  for (const [encoding,type] of [['jpeg','image/jpeg'],['png','image/png'],['webp','image/webp']]) {
    const bytes=await sharp({create:{width:4,height:3,channels:3,background:'#345645'}}).toFormat(encoding).toBuffer();
    assert.equal(sniffCover(bytes),type);
  }
  assert.equal(sniffCover(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>')), null);
  assert.equal(sniffCover(Uint8Array.from([255,216,255])), null);
  assert.equal(validCoverId('../other'),false);
  assert.equal(validCoverId('cmx0123abc'),true);
});

test('public cover routes never expose private storage keys', () => {
  const product={id:'a123',updatedAt:new Date(1000)};
  assert.equal(coverSrc(product),null);
  assert.equal(coverSrc({...product,coverImageKey:'private/object.webp'}),'/api/product-images/a123?v=1000');
});
