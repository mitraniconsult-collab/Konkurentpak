export const materials = ["corrugated","cardboard","paper"] as const;
export const flutes = ["E","B","C","EC","BC"] as const;
export const colours = ["brown","white","print"] as const;
export const attributeLabels = {
  bg:{corrugated:"Велпапе",cardboard:"Картон",paper:"Хартия",brown:"Кафяв",white:"Бял",print:"С печат"},
  en:{corrugated:"Corrugated board",cardboard:"Cardboard",paper:"Paper",brown:"Brown",white:"White",print:"Printed"}
};
export function productAttributes(input:Record<string,unknown>) {
  const option=(key:string,values:readonly string[])=>{
    const value=input[key];if(value===undefined)return undefined;
    if(value===null||value==="")return null;
    return typeof value==="string" && values.includes(value)?value:false;
  };
  const dimension=(key:string)=>{
    const value=input[key];if(value===undefined)return undefined;
    if(value===null||value==="")return null;
    return typeof value==="number"&&Number.isSafeInteger(value)&&value>=1&&value<=10000?value:false;
  };
  const material=option("material",materials),flute=option("flute",flutes),colour=option("colour",colours);
  const lengthMm=dimension("lengthMm"),widthMm=dimension("widthMm"),heightMm=dimension("heightMm");
  if([material,flute,colour,lengthMm,widthMm,heightMm].includes(false))return null;
  return {material:material as string|null|undefined,flute:flute as string|null|undefined,colour:colour as string|null|undefined,lengthMm:lengthMm as number|null|undefined,widthMm:widthMm as number|null|undefined,heightMm:heightMm as number|null|undefined};
}
