import { cleanAutoName } from '../prisma/import-idrecipes';
for (const s of ['beberapa lembar rumput laut','lembar rumput laut','bawang prey iris tipis','tepung protein tinggi']) console.log(JSON.stringify(s),'=>',JSON.stringify(cleanAutoName(s)));
