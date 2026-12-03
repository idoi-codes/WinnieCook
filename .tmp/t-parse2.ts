import { parseEntry, toGrams } from '../prisma/import-idrecipes';
for (const [slug,s] of [['lada-hitam-bubuk','1/2 sdt lada bubuk'],['pala-bubuk','1/2 butir pala'],['ketumbar-bubuk','1/2 sendok teh ketumbar'],['krim-masak','3/4 c. sour cream']] as const) { const p=parseEntry(s)!; console.log(slug, JSON.stringify(p), '=>', toGrams(slug,p,{slug,unit:'',packSize:1,priceIdr:1})); }
