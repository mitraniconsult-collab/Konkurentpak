import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCatalogQuery } from '../lib/catalog-query.ts';
import { localizedName, productStructuredData, safeJsonLd } from '../lib/catalog-seo.ts';

test('catalogue query converts prices to exact cents and rejects invalid ranges and oversized pagination', () => {
  const query=parseCatalogQuery(new URLSearchParams('minPrice=1.09&maxPrice=19.90&page=2&limit=12&inStock=true'));
  assert.equal(query.minPrice,109);assert.equal(query.maxPrice,1990);assert.equal(query.page,2);assert.equal(query.inStock,true);
  for(const input of ['minPrice=-1','minPrice=2&maxPrice=1','minPrice=1.999','page=0','page=1001','limit=49','sort=sql-injection'])assert.equal(parseCatalogQuery(new URLSearchParams(input)),null);
  assert.equal(parseCatalogQuery(new URLSearchParams('minPrice=&maxPrice=')).minPrice,undefined);
});
test('product metadata uses translated names, excludes fabricated offers, and escapes script-closing input', () => {
  const product={sku:'QA',slug:'test-box',nameBg:'Кутия',nameEn:null,descriptionBg:'</script><script>alert(1)</script>',descriptionEn:null,priceCents:0,currency:'EUR',stock:0};
  assert.equal(localizedName(product,'en'),'Кутия');
  const quote=productStructuredData(product,'bg','https://example.com');
  assert.equal('offers' in quote,false);
  const safe=safeJsonLd(quote);assert.equal(safe.includes('</script>'),false);assert.equal(JSON.parse(safe).description,product.descriptionBg);
  const priced=productStructuredData({...product,priceCents:1299,stock:7,nameEn:'Box'},'en','https://example.com');
  assert.equal(priced.name,'Box');assert.equal(priced.offers.price,'12.99');assert.equal(priced.offers.availability,'https://schema.org/InStock');assert.equal(priced.offers.priceSpecification.valueAddedTaxIncluded,false);
});
