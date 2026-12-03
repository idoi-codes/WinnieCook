import { parseEntry } from '../prisma/import-idrecipes';
for (const s of ['1/2 sdt lada bubuk','1/2 butir pala','3/4 c. sour cream','1 1/2 cm kunyit','1/2 sendok teh ketumbar','3 buah cabe besar, iris serong']) console.log(JSON.stringify(s),'=>',JSON.stringify(parseEntry(s)));
