import { cleanAutoName, autoIngredientDraft, parseEntry } from '../prisma/import-idrecipes';
const s='Beberapa lembar rumput laut (nori) (saya pakai nori mama suka)';
const p=parseEntry(s); console.log(JSON.stringify(p));
console.log('clean:', JSON.stringify(cleanAutoName(p.name)));
console.log('draft:', JSON.stringify(autoIngredientDraft(p.name,'udang',new Map())));
