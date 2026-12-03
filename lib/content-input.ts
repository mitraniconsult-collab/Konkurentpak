export const pageSlugs=["about","contact","privacy","cookies","terms","delivery"] as const;
export const legalSlugs=["privacy","cookies","terms","delivery"] as const;
export function contentInput(input:unknown) {
  if(!input||typeof input!=="object"||Array.isArray(input))return null;
  const data=input as Record<string,unknown>;
  if(typeof data.slug!=="string"||!(pageSlugs as readonly string[]).includes(data.slug)||typeof data.published!=="boolean")return null;
  const text=(key:string,max:number)=>typeof data[key]==="string"&&(data[key] as string).trim().length>0&&(data[key] as string).length<=max?(data[key] as string).trim():null;
  const titleBg=text("titleBg",200),titleEn=text("titleEn",200),bodyBg=text("bodyBg",25000),bodyEn=text("bodyEn",25000);
  if(!titleBg||!titleEn||!bodyBg||!bodyEn)return null;
  return {slug:data.slug,titleBg,titleEn,bodyBg,bodyEn,published:data.published};
}

export function legalNeedsReview(slug:string,role:string,confirmed:unknown){return (legalSlugs as readonly string[]).includes(slug)&&!(role==='admin'&&confirmed===true);}
