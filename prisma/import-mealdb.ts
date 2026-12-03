/**
 * Impor resep internasional dari TheMealDB (https://www.themealdb.com/api.php).
 * Offline import: fetch sekali, normalisasi ukuran, map ke bahan master,
 * simpan ke DB. Biaya per porsi dihitung aplikasi dari kuantitas yang sudah
 * dinormalisasi, jadi tidak ada panggilan API saat user request.
 *
 * Pemakaian:
 *   npx tsx prisma/import-mealdb.ts            (dry-run: hanya laporan)
 *   npx tsx prisma/import-mealdb.ts --write    (impor + unduh gambar)
 *   npx tsx prisma/import-mealdb.ts --verbose  (tampilkan alasan gugur)
 */
import { PrismaClient } from "@prisma/client";
import { promises as fs } from "node:fs";
import path from "node:path";

const prisma = new PrismaClient();

const CACHE_PATH = ".tmp/mealdb-cache.json";
const IMAGE_DIR = "public/images/recipes";
const CREDIT_PATH = "public/images/recipes/CREDITS.txt";
const WRITE = process.argv.includes("--write");
const VERBOSE = process.argv.includes("--verbose");
const PER_AREA = Number(
  process.argv.find((a) => a.startsWith("--per-area="))?.split("=")[1] ?? 3
);

const AREAS = [
  "Malaysian",
  "Thai",
  "Japanese",
  "Chinese",
  "Italian",
  "Indian",
  "Mexican",
  "Filipino",
  "American",
  "British",
  "French",
  "Turkish",
  "Greek",
  "Vietnamese",
];

const ALLOWED_CATEGORIES = new Set([
  "beef",
  "chicken",
  "seafood",
  "vegetarian",
  "vegan",
  "pasta",
  "side",
]);

const AREA_LABEL: Record<string, string> = {
  Malaysian: "Malaysia",
  Thai: "Thailand",
  Japanese: "Jepang",
  Chinese: "Tiongkok",
  Italian: "Italia",
  Indian: "India",
  Mexican: "Meksiko",
  Filipino: "Filipina",
  American: "Amerika Serikat",
  British: "Inggris",
  French: "Prancis",
  Turkish: "Turki",
  Greek: "Yunani",
  Vietnamese: "Vietnam",
};

// Bahan tambahan yang dibutuhkan masakan impor. Harga estimasi pasar modern,
// bukan harga terverifikasi (isVerifiedPrice=false) dan bisa diedit admin.
const EXTRA_INGREDIENTS = [
  { slug: "brokoli", name: "Brokoli", category: "Sayur & Pelengkap", unit: "gram", packSize: 500, packLabel: "500 g", priceIdr: 25000 },
  { slug: "paprika-merah", name: "Paprika merah", category: "Sayur & Pelengkap", unit: "gram", packSize: 500, packLabel: "500 g", priceIdr: 28000 },
  { slug: "paprika-hijau", name: "Paprika hijau", category: "Sayur & Pelengkap", unit: "gram", packSize: 500, packLabel: "500 g", priceIdr: 24000 },
  { slug: "selada", name: "Selada", category: "Sayur & Pelengkap", unit: "gram", packSize: 250, packLabel: "250 g", priceIdr: 12000 },
  { slug: "sawi-putih", name: "Sawi putih", category: "Sayur & Pelengkap", unit: "gram", packSize: 500, packLabel: "500 g", priceIdr: 12000 },
  { slug: "kacang-polong", name: "Kacang polong", category: "Sayur & Pelengkap", unit: "gram", packSize: 500, packLabel: "500 g", priceIdr: 18000 },
  { slug: "alpukat", name: "Alpukat", category: "Sayur & Pelengkap", unit: "buah", packSize: 2, packLabel: "2 buah", priceIdr: 15000 },
  { slug: "nanas", name: "Nanas", category: "Sayur & Pelengkap", unit: "buah", packSize: 1, packLabel: "1 buah (±1 kg)", priceIdr: 12000 },
  { slug: "jeruk-nipis", name: "Jeruk nipis", category: "Sayur & Pelengkap", unit: "buah", packSize: 8, packLabel: "8 buah (±500 g)", priceIdr: 10000 },
  { slug: "madu", name: "Madu", category: "Bumbu & Rempah", unit: "ml", packSize: 500, packLabel: "500 ml", priceIdr: 45000 },
  { slug: "krim-masak", name: "Krim masak", category: "Sembako", unit: "ml", packSize: 200, packLabel: "200 ml", priceIdr: 18000 },
  { slug: "mayones", name: "Mayones", category: "Sembako", unit: "ml", packSize: 200, packLabel: "200 ml", priceIdr: 16000 },
  { slug: "saus-worcester", name: "Saus Worcester", category: "Bumbu & Rempah", unit: "ml", packSize: 150, packLabel: "150 ml", priceIdr: 15000 },
  { slug: "saus-ikan", name: "Saus ikan", category: "Bumbu & Rempah", unit: "ml", packSize: 200, packLabel: "200 ml", priceIdr: 22000 },
  { slug: "minyak-wijen", name: "Minyak wijen", category: "Bumbu & Rempah", unit: "ml", packSize: 150, packLabel: "150 ml", priceIdr: 26000 },
  { slug: "keju-mozzarella", name: "Keju mozzarella", category: "Sembako", unit: "gram", packSize: 200, packLabel: "200 g", priceIdr: 25000 },
  { slug: "santan-uht", name: "Santan UHT", category: "Sembako", unit: "ml", packSize: 400, packLabel: "400 ml", priceIdr: 13000 },
];

type MealDetail = {
  idMeal: string;
  strMeal: string;
  strCategory: string;
  strArea: string;
  strInstructions: string;
  strMealThumb: string;
  strTags: string | null;
  [key: string]: string | null;
};

const MINOR_SKIP = new Set([
  "salt",
  "sea salt",
  "kosher salt",
  "water",
  "boiling water",
  "hot water",
  "cold water",
  "bottle of water",
  "stock",
  "chicken stock",
  "beef stock",
  "unsalted beef stock",
  "vegetable stock",
  "stock cube",
  "hot beef stock",
  "hot chicken stock",
  "hot vegetable stock",
  "chicken stock cube",
  "vegetable stock cube",
  "beef stock cube",
  "chicken bouillon powder",
  "bouillon",
  "beef stock concentrate",
  "onion salt",
  "baking powder",
  "baking soda",
  "bicarbonate of soda",
  "yeast",
  "vanilla",
  "vanilla extract",
  "cinnamon",
  "cinnamon stick",
  "ground cinnamon",
  "cardamom",
  "cloves",
  "star anise",
  "bay leaf",
  "bay leaves",
  "cumin",
  "ground cumin",
  "paprika",
  "smoked paprika",
  "chilli powder",
  "chili powder",
  "red pepper flakes",
  "chilli flakes",
  "red chilli flakes",
  "dried chilli flakes",
  "five spice powder",
  "chinese five spice powder",
  "sichuan pepper",
  "fermented black beans",
  "oregano",
  "dried oregano",
  "italian seasoning",
  "rosemary",
  "thyme",
  "sage",
  "marjoram",
  "allspice",
  "nutmeg",
  "ground nutmeg",
  "fennel",
  "fennel bulb",
  "fennel seeds",
  "white wine",
  "red wine",
  "sherry",
  "dry sherry",
  "rice wine",
  "shaoxing wine",
  "cooking wine",
  "sake",
  "mirin",
  "dark rum",
  "beer",
  "sesame oil",
  "honey",
  "duck sauce",
  "plum sauce",
  "pickle juice",
  "bamboo shoot",
  "bamboo shoots",
  "water chestnut",
  "water chestnuts",
  "monosodium glutamate",
  "msg",
  "food colouring",
  "food coloring",
  "olives",
  "black olives",
  "green olives",
  "pitted black olives",
  "sultanas",
  "raisins",
  "desiccated coconut",
  "chocolate",
  "dark chocolate",
  "milk chocolate",
  "cocoa",
  "coffee",
  "gelatine",
  "icing sugar",
  "cornichons",
  "capers",
  "white pepper",
]);

const INGREDIENT_MAP: Record<string, string> = {
  // Protein hewani
  chicken: "daging-ayam-ras",
  "chicken breast": "daging-ayam-ras",
  "chicken breasts": "daging-ayam-ras",
  "chicken thigh": "daging-ayam-ras",
  "chicken thighs": "daging-ayam-ras",
  "chicken leg": "daging-ayam-ras",
  "chicken legs": "daging-ayam-ras",
  "chicken wings": "daging-ayam-ras",
  "chicken drumsticks": "daging-ayam-ras",
  "whole chicken": "daging-ayam-ras",
  "boneless chicken": "daging-ayam-ras",
  "chicken fillet": "daging-ayam-ras",
  beef: "daging-sapi-slice",
  "beef steak": "daging-sapi-slice",
  "beef fillet": "daging-sapi-slice",
  "beef brisket": "daging-sapi-slice",
  "beef shin": "daging-sapi-slice",
  "stewing steak": "daging-sapi-slice",
  "sirloin steak": "daging-sapi-slice",
  "beef mince": "daging-sapi-giling",
  "minced beef": "daging-sapi-giling",
  "lean minced beef": "daging-sapi-giling",
  "ground beef": "daging-sapi-giling",
  mince: "daging-sapi-giling",
  eggs: "telur-ayam-ras",
  egg: "telur-ayam-ras",
  "egg yolks": "telur-ayam-ras",
  "egg yolk": "telur-ayam-ras",
  "egg white": "telur-ayam-ras",
  "egg whites": "telur-ayam-ras",
  prawns: "udang-segar",
  "king prawns": "udang-segar",
  "raw king prawns": "udang-segar",
  "raw tiger prawns": "udang-segar",
  "tiger prawns": "udang-segar",
  shrimp: "udang-segar",
  "large prawns": "udang-segar",
  "raw frozen prawns": "udang-segar",
  tuna: "tuna-kaleng",
  "canned tuna": "tuna-kaleng",
  sardines: "sarden-kaleng",
  pilchards: "sarden-kaleng",
  anchovies: "teri-medan",
  "anchovy fillet": "teri-medan",
  "anchovy fillets": "teri-medan",
  "dried shrimp": "teri-medan",
  "white fish": "ikan-nila",
  "fish fillets": "ikan-nila",
  "fish fillet": "ikan-nila",
  mackerel: "ikan-kembung",
  chorizo: "sosis-ayam-siap-masak",
  sausages: "sosis-ayam-siap-masak",
  sausage: "sosis-ayam-siap-masak",

  // Bumbu dasar
  onion: "bawang-bombay",
  onions: "bawang-bombay",
  "onion powder": "bawang-bombay",
  "red onion": "bawang-merah",
  "red onions": "bawang-merah",
  shallots: "bawang-merah",
  shallot: "bawang-merah",
  challots: "bawang-merah",
  garlic: "bawang-putih",
  "garlic powder": "bawang-putih",
  "garlic clove": "bawang-putih",
  "garlic cloves": "bawang-putih",
  "cloves garlic": "bawang-putih",
  "garlic paste": "bawang-putih",
  "minced garlic": "bawang-putih",
  "ground garlic": "bawang-putih",
  "spring onion": "daun-bawang",
  "spring onions": "daun-bawang",
  scallions: "daun-bawang",
  chives: "daun-bawang",
  ginger: "jahe",
  "ginger paste": "jahe",
  "minced ginger": "jahe",
  "ground ginger": "jahe",
  "ginger cordial": "jahe",
  galangal: "lengkuas",
  "galangal paste": "lengkuas",
  lemongrass: "serai",
  "lemongrass stalk": "serai",
  "lemongrass stalks": "serai",
  turmeric: "kunyit",
  "ground turmeric": "kunyit",
  "coriander leaves": "daun-kemangi",
  coriander: "daun-kemangi",
  corriander: "daun-kemangi",
  cilantro: "daun-kemangi",
  "cilantro leaves": "daun-kemangi",
  basil: "daun-kemangi",
  "basil leaves": "daun-kemangi",
  "thai basil": "daun-kemangi",
  mint: "daun-kemangi",
  parsley: "seledri",
  celery: "seledri",
  "celery stick": "seledri",
  "celery sticks": "seledri",
  "coriander seeds": "ketumbar-bubuk",
  "ground coriander": "ketumbar-bubuk",
  "black pepper": "lada-hitam-bubuk",
  "black pepper powder": "lada-hitam-bubuk",
  "white pepper powder": "lada-hitam-bubuk",
  "cayenne pepper": "cabai-merah-keriting",
  cajun: "bumbu-kari-instan",
  "cajun spice": "bumbu-kari-instan",
  "chinese long beans": "buncis",
  "chilli": "cabai-merah-keriting",
  chillies: "cabai-merah-keriting",
  chili: "cabai-merah-keriting",
  "red chilli": "cabai-merah-keriting",
  "red chillies": "cabai-merah-keriting",
  "red chili": "cabai-merah-keriting",
  "dried chillies": "cabai-merah-keriting",
  "dried red chillies": "cabai-merah-keriting",
  "ancho chillies": "cabai-merah-keriting",
  "chilli pepper": "cabai-merah-keriting",
  "green chilli": "cabai-hijau",
  "green chillies": "cabai-hijau",
  jalapeno: "cabai-hijau",
  "birds eye chillies": "cabai-rawit-merah",
  "birds eye chilli": "cabai-rawit-merah",
  "bird eye chilli": "cabai-rawit-merah",
  "birds-eye chillies": "cabai-rawit-merah",
  "birds-eye chilli": "cabai-rawit-merah",
  "red pepper": "paprika-merah",
  "red bell pepper": "paprika-merah",
  "bell pepper": "paprika-merah",
  "green pepper": "paprika-hijau",
  "green bell pepper": "paprika-hijau",
  "yellow pepper": "paprika-hijau",

  // Sayur
  tomato: "tomat-merah",
  tomatoes: "tomat-merah",
  "cherry tomatoes": "tomat-merah",
  "plum tomatoes": "tomat-merah",
  "baby plum tomatoes": "tomat-merah",
  "grape tomatoes": "tomat-merah",
  "diced tomatoes": "tomat-merah",
  "canned tomatoes": "tomat-merah",
  "tinned tomatos": "tomat-merah",
  "chopped tomatoes": "tomat-merah",
  "tomato puree": "saus-tomat-botol",
  "tomato paste": "saus-tomat-botol",
  passata: "saus-tomat-botol",
  "tomato sauce": "saus-tomat-botol",
  "tomato ketchup": "saus-tomat-botol",
  ketchup: "saus-tomat-botol",
  potato: "kentang",
  potatoes: "kentang",
  "new potatoes": "kentang",
  carrot: "wortel",
  carrots: "wortel",
  cabbage: "kol",
  "white cabbage": "kol",
  "chinese cabbage": "kol",
  "napa cabbage": "kol",
  "chinese leaf": "kol",
  spinach: "bayam",
  "baby spinach": "bayam",
  "green bean": "buncis",
  "green beans": "buncis",
  asparagus: "buncis",
  beansprouts: "taoge",
  "bean sprouts": "taoge",
  "mung bean sprouts": "taoge",
  mushrooms: "jamur-tiram",
  mushroom: "jamur-tiram",
  "shiitake mushrooms": "jamur-tiram",
  "oyster mushrooms": "jamur-tiram",
  "button mushrooms": "jamur-tiram",
  "chestnut mushrooms": "jamur-tiram",
  "wood ear mushrooms": "jamur-tiram",
  aubergine: "terong",
  eggplant: "terong",
  "egg plants": "terong",
  cucumber: "timun-segar",
  sweetcorn: "jagung-manis",
  corn: "jagung-manis",
  "pak choi": "sawi-hijau",
  "baby pak koi": "sawi-hijau",
  "bok choy": "sawi-hijau",
  kale: "sawi-hijau",
  "chinese broccoli": "sawi-hijau",
  broccoli: "brokoli",
  "tenderstem broccoli": "brokoli",
  "napa cabbage leaves": "kol",
  lettuce: "selada",
  "little gem lettuce": "selada",
  "baby gem lettuce": "selada",
  watercress: "selada",
  pumpkin: "labu-siam",
  squash: "labu-siam",
  "butternut squash": "labu-siam",
  zucchini: "labu-siam",
  courgette: "labu-siam",
  courgettes: "labu-siam",
  peas: "kacang-polong",
  "frozen peas": "kacang-polong",
  "sugar snap peas": "kacang-polong",
  "snow peas": "kacang-polong",
  mangetout: "kacang-polong",
  "pineapple chunks": "nanas",
  "pineapple juice": "nanas",
  pineapple: "nanas",
  avocado: "alpukat",
  tofu: "tahu-putih",
  "silken tofu": "tahu-putih",
  "firm tofu": "tahu-putih",
  tempeh: "tempe-papan",
  "cannellini beans": "kacang-merah-kaleng",
  "borlotti beans": "kacang-merah-kaleng",
  "black beans": "kacang-merah-kaleng",
  chickpeas: "kacang-merah-kaleng",
  "kidney beans": "kacang-merah-kaleng",
  "baked beans": "kacang-merah-kaleng",
  "refried beans": "kacang-merah-kaleng",
  "green red lentils": "kacang-merah-kaleng",

  // Susu & keju
  "coconut milk": "santan-uht",
  "coconut cream": "santan-uht",
  milk: "susu-uht",
  "whole milk": "susu-uht",
  "semi-skimmed milk": "susu-uht",
  "condensed milk": "susu-uht",
  "evaporated milk": "susu-uht",
  "soya milk": "susu-uht",
  butter: "mentega",
  "unsalted butter": "mentega",
  "salted butter": "mentega",
  "vegan butter": "mentega",
  cheese: "keju-cheddar",
  "cheddar cheese": "keju-cheddar",
  parmesan: "keju-cheddar",
  "parmesan cheese": "keju-cheddar",
  "parmigiano-reggiano": "keju-cheddar",
  "parmigiano reggiano": "keju-cheddar",
  pecorino: "keju-cheddar",
  "monterey jack cheese": "keju-cheddar",
  "shredded monterey jack cheese": "keju-cheddar",
  "shredded mexican cheese": "keju-cheddar",
  mozzarella: "keju-mozzarella",
  "mozzarella balls": "keju-mozzarella",
  yogurt: "yogurt-plain",
  "greek yogurt": "yogurt-plain",
  "natural yogurt": "yogurt-plain",
  "fromage frais": "yogurt-plain",
  mayonnaise: "mayones",
  "sour cream": "krim-masak",
  "creme fraiche": "krim-masak",
  "heavy cream": "krim-masak",
  "double cream": "krim-masak",
  "clotted cream": "krim-masak",
  mascarpone: "krim-masak",

  // Tepung & karbo
  flour: "tepung-terigu",
  "plain flour": "tepung-terigu",
  "self-raising flour": "tepung-terigu",
  "all purpose flour": "tepung-terigu",
  cornflour: "tepung-terigu",
  cornstarch: "tepung-terigu",
  "corn flour": "tepung-terigu",
  starch: "tepung-terigu",
  "potato starch": "tepung-terigu",
  breadcrumbs: "tepung-panir",
  panko: "tepung-panir",
  rice: "beras-medium",
  "basmati rice": "beras-medium",
  "jasmine rice": "beras-medium",
  "long grain rice": "beras-medium",
  "sushi rice": "beras-medium",
  "brown rice": "beras-medium",
  "rice noodles": "bihun",
  "flat rice noodles": "bihun",
  "rice stick noodles": "bihun",
  "brown rice noodle": "bihun",
  "vermicelli rice noodles": "bihun",
  vermicelli: "bihun",
  "rice vermicelli": "bihun",
  noodles: "mie-telur",
  "egg noodles": "mie-telur",
  "udon noodles": "mie-telur",
  udon: "mie-telur",
  spaghetti: "pasta-spaghetti",
  pasta: "pasta-spaghetti",
  penne: "pasta-spaghetti",
  "penne rigate": "pasta-spaghetti",
  fusilli: "pasta-spaghetti",
  linguine: "pasta-spaghetti",
  "linguine pasta": "pasta-spaghetti",
  tagliatelle: "pasta-spaghetti",
  "lasagne sheets": "pasta-spaghetti",
  fettuccine: "pasta-spaghetti",
  "bowtie pasta": "pasta-spaghetti",
  farfalle: "pasta-spaghetti",
  rigatoni: "pasta-spaghetti",
  "paccheri pasta": "pasta-spaghetti",
  macaroni: "makaroni",
  tortillas: "tortilla-wrap",
  tortilla: "tortilla-wrap",
  "flour tortillas": "tortilla-wrap",
  "flour tortilla": "tortilla-wrap",
  "corn tortillas": "tortilla-wrap",
  "corn tortilla": "tortilla-wrap",
  "hard taco shells": "tortilla-wrap",
  "taco shells": "tortilla-wrap",
  bread: "roti-tawar",
  baguette: "roti-tawar",
  "wholegrain bread": "roti-tawar",
  "sourdough bread": "roti-tawar",

  // Saus & cairan
  "soy sauce": "kecap-asing",
  "light soy sauce": "kecap-asing",
  "dark soy sauce": "kecap-manis",
  "sweet soy sauce": "kecap-manis",
  "oyster sauce": "saus-tiram-sachet",
  "hoisin sauce": "saus-tiram-sachet",
  "fish sauce": "saus-ikan",
  "thai fish sauce": "saus-ikan",
  "worcestershire sauce": "saus-worcester",
  "olive oil": "minyak-goreng-minyakita",
  "extra virgin olive oil": "minyak-goreng-minyakita",
  "vegetable oil": "minyak-goreng-minyakita",
  "sunflower oil": "minyak-goreng-minyakita",
  "groundnut oil": "minyak-goreng-minyakita",
  "ground nut oil": "minyak-goreng-minyakita",
  "peanut oil": "minyak-goreng-minyakita",
  "canola oil": "minyak-goreng-minyakita",
  "high heat cooking oil": "minyak-goreng-minyakita",
  oil: "minyak-goreng-minyakita",
  "sesame seed oil": "minyak-wijen",
  vinegar: "cuka-masak",
  "white vinegar": "cuka-masak",
  "white wine vinegar": "cuka-masak",
  "rice vinegar": "cuka-masak",
  "seasoned rice vinegar": "cuka-masak",
  "red wine vinegar": "cuka-masak",
  "balsamic vinegar": "cuka-masak",
  "apple cider vinegar": "cuka-masak",
  lime: "jeruk-nipis",
  limes: "jeruk-nipis",
  lemon: "jeruk-nipis",
  lemons: "jeruk-nipis",
  "lime juice": "jeruk-nipis",
  "lemon juice": "jeruk-nipis",
  "lime juice and zest": "jeruk-nipis",
  orange: "jeruk-nipis",
  "orange zest": "jeruk-nipis",
  "orange juice": "jeruk-nipis",
  "tamarind paste": "asam-jawa",
  "tamarind concentrate": "asam-jawa",
  "peanut butter": "kacang-tanah-kupas",
  peanuts: "kacang-tanah-kupas",
  peanut: "kacang-tanah-kupas",
  sugar: "gula-pasir",
  "caster sugar": "gula-pasir",
  "granulated sugar": "gula-pasir",
  "white sugar": "gula-pasir",
  "brown sugar": "gula-jawa",
  "dark brown sugar": "gula-jawa",
  "light brown sugar": "gula-jawa",
  "palm sugar": "gula-jawa",
  muscovado: "gula-jawa",
  "muscovado sugar": "gula-jawa",
  jaggery: "gula-jawa",
  "sesame seeds": "wijen-sangrai",
  "sesame seed": "wijen-sangrai",
  "thai red curry paste": "bumbu-kari-instan",
  "thai green curry paste": "bumbu-kari-instan",
  "massaman curry paste": "bumbu-kari-instan",
  "panang curry paste": "bumbu-kari-instan",
  "curry paste": "bumbu-kari-instan",
  "curry powder": "bumbu-kari-instan",
  "garam masala": "bumbu-kari-instan",
  masala: "bumbu-kari-instan",
  gochujang: "gochujang",
  "shrimp paste": "terasi-udang-sachet",
  "kaffir lime leaves": "daun-jeruk-salam",
  "makrut lime leaves": "daun-jeruk-salam",
  "lime leaves": "daun-jeruk-salam",
  "lime leaf": "daun-jeruk-salam",
  "doubanjiang": "saus-sambal-botol",
  "chilli bean paste": "saus-sambal-botol",
  "chili bean paste": "saus-sambal-botol",
  "sriracha": "saus-sambal-botol",
  "hot sauce": "saus-sambal-botol",
  hotsauce: "saus-sambal-botol",
  "chilli sauce": "saus-sambal-botol",
  "chili sauce": "saus-sambal-botol",
  "sweet chilli sauce": "saus-sambal-botol",
  "thai chilli jam": "saus-sambal-botol",
  "harissa spice": "saus-sambal-botol",
  harissa: "saus-sambal-botol",
  salsa: "saus-tomat-botol",
  "green salsa": "saus-sambal-botol",
  "enchilada sauce": "saus-tomat-botol",
};

const PIECE_GRAMS: Record<string, number> = {
  "daging-ayam-ras": 200,
  "daging-sapi-slice": 150,
  "daging-sapi-giling": 100,
  "telur-ayam-ras": 50,
  "bawang-merah": 30,
  "bawang-putih": 5,
  "bawang-bombay": 150,
  "daun-bawang": 10,
  "cabai-merah-keriting": 10,
  "cabai-hijau": 10,
  "cabai-rawit-merah": 5,
  "paprika-merah": 150,
  "paprika-hijau": 150,
  "tomat-merah": 100,
  kentang: 150,
  wortel: 80,
  "timun-segar": 200,
  terong: 250,
  "jagung-manis": 300,
  "udang-segar": 15,
  "asam-jawa": 30,
  "jeruk-nipis": 60,
  alpukat: 200,
  nanas: 1000,
  "daun-kemangi": 5,
  "daun-jeruk-salam": 1,
  serai: 15,
  jahe: 15,
  lengkuas: 20,
  kunyit: 10,
  "tahu-putih": 300,
  "tempe-papan": 250,
  "roti-tawar": 30,
  "tortilla-wrap": 40,
  "kacang-tanah-kupas": 2,
  "wijen-sangrai": 1,
  "keju-cheddar": 20,
  "keju-mozzarella": 100,
  mentega: 15,
  kol: 800,
  brokoli: 20,
  selada: 100,
  "sawi-hijau": 250,
  "sawi-putih": 500,
  "jamur-tiram": 20,
  "labu-siam": 500,
  "mie-telur": 80,
  bihun: 100,
  "pasta-spaghetti": 100,
  makaroni: 100,
  "kacang-polong": 100,
};

const COUNT_GRAMS: Record<string, number> = {
  clove: 5,
  cloves: 5,
  can: 400,
  cans: 400,
  tin: 400,
  tins: 400,
  slice: 30,
  slices: 30,
  piece: 100,
  pieces: 100,
  whole: 100,
  bunch: 100,
  bunches: 100,
  handful: 30,
  handfuls: 30,
  stalk: 15,
  stalks: 15,
  sprig: 5,
  sprigs: 5,
  pinch: 1,
  pinches: 1,
  dash: 1,
  dashes: 1,
  packet: 20,
  packets: 20,
  sachet: 20,
  sachets: 20,
  bag: 200,
  bags: 200,
  head: 800,
  heads: 800,
  stick: 40,
  sticks: 40,
  pot: 200,
  tub: 200,
  tubs: 200,
  knob: 15,
  fillet: 150,
  fillets: 150,
  breast: 200,
  breasts: 200,
  thigh: 150,
  thighs: 150,
  leg: 200,
  legs: 200,
  wing: 80,
  wings: 80,
};

const UNIT_GRAMS: Record<string, number> = {
  gram: 1,
  ml: 1,
  ikat: 250,
  pack: 250,
  ekor: 400,
  buah: 300,
  bungkus: 300,
  papan: 250,
  kaleng: 400,
  lembar: 30,
  sachet: 20,
  batang: 15,
};

const UNIT_GRAMS_BY_SLUG: Record<string, Record<string, number>> = {
  "tortilla-wrap": { pack: 320 },
  "ikan-lele-segar": { pack: 500 },
  "ikan-nila": { ekor: 400 },
  "daun-jeruk-salam": { bungkus: 100 },
  "kacang-merah-kaleng": { kaleng: 200 },
  "tuna-kaleng": { kaleng: 155 },
  "sarden-kaleng": { kaleng: 155 },
  "jeruk-nipis": { buah: 60 },
  alpukat: { buah: 200 },
  nanas: { buah: 1000 },
  serai: { batang: 15 },
};

const TO_SERVE_GRAMS: Record<string, number> = {
  "beras-medium": 150,
  "mie-telur": 100,
  bihun: 100,
  "pasta-spaghetti": 100,
  makaroni: 100,
  "roti-tawar": 60,
  "tortilla-wrap": 40,
  "jeruk-nipis": 60,
  "wijen-sangrai": 5,
  "daun-kemangi": 10,
  "daun-bawang": 10,
  seledri: 10,
  "asam-jawa": 15,
  "saus-sambal-botol": 15,
  "saus-tomat-botol": 15,
  "kecap-asing": 10,
  "minyak-goreng-minyakita": 15,
  "minyak-wijen": 5,
  "saus-ikan": 15,
  "saus-tiram-sachet": 20,
  "bumbu-kari-instan": 20,
  "kacang-tanah-kupas": 20,
};

// gram per ml untuk bahan padat yang sering diukur pakai cup/tbsp.
const DENSITY: Record<string, number> = {
  "tepung-terigu": 0.5,
  "tepung-panir": 0.45,
  "tepung-bumbu": 0.5,
  "gula-pasir": 0.83,
  "gula-jawa": 0.8,
  "beras-medium": 0.79,
  "keju-cheddar": 0.47,
  "keju-mozzarella": 0.5,
  "kacang-tanah-kupas": 0.6,
  "wijen-sangrai": 0.6,
  "pasta-spaghetti": 0.45,
  makaroni: 0.45,
  "mie-telur": 0.4,
  bihun: 0.4,
  "kacang-polong": 0.6,
  "jagung-manis": 0.6,
};

const MASS: Record<string, number> = {
  g: 1,
  gram: 1,
  grams: 1,
  gr: 1,
  kg: 1000,
  kilogram: 1000,
  kilograms: 1000,
  oz: 28,
  ounce: 28,
  ounces: 28,
  lb: 453,
  lbs: 453,
  pound: 453,
  pounds: 453,
};

const VOLUME: Record<string, number> = {
  ml: 1,
  milliliter: 1,
  millilitre: 1,
  milliliters: 1,
  l: 1000,
  liter: 1000,
  litre: 1000,
  liters: 1000,
  litres: 1000,
  cup: 240,
  cups: 240,
  tbsp: 15,
  tbsps: 15,
  tblsp: 15,
  tbls: 15,
  tbs: 15,
  tablespoon: 15,
  tablespoons: 15,
  tsp: 5,
  tsps: 5,
  teaspoon: 5,
  teaspoons: 5,
};

type Converted = { qty: number; note: string } | null;

const FRACTIONS: Record<string, number> = {
  "½": 0.5,
  "⅓": 1 / 3,
  "⅔": 2 / 3,
  "¼": 0.25,
  "¾": 0.75,
  "⅛": 0.125,
};

function normalizeName(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^fresh\s+/, "")
    .trim();
}

const NO_AMOUNT = /^(to serve|to taste|garnish|chopped|for brushing|for frying|for deep frying|fry|frying|splash|topping|top|as required|as needed|optional)\b/i;

function parseMeasure(raw: string): { qty: number; unit: string } {
  let text = raw.trim().toLowerCase();
  for (const [k, v] of Object.entries(FRACTIONS)) text = text.replaceAll(k, ` ${v} `);
  text = text.replace(/(\d)\s+(\d+)\/(\d+)/g, (_m, a, b, c) => String(Number(a) + Number(b) / Number(c)));
  text = text.replace(/(\d+)\/(\d+)/g, (_m, a, b) => String(Number(a) / Number(b)));
  text = text.replace(/[–—]/g, "-");
  text = text.replace(/(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)/g, (_m, a, b) =>
    String((Number(a) + Number(b)) / 2)
  );
  text = text.replace(/\s+/g, " ").trim();

  if (/^(juice|zest|zest and juice|juice and zest)( of)?\b/.test(text)) {
    const num = text.match(/(\d+(?:\.\d+)?)/);
    return { qty: num ? Number(num[1]) : 1, unit: "whole" };
  }

  // 1 x 300ml / 2 x 400g tins
  let m = text.match(/^(\d+(?:\.\d+)?)\s*x\s*(\d+(?:\.\d+)?)\s*(kg|g|gr|grams?|ml|l|litres?|liters?|oz|lb|lbs)\b/);
  if (m) return { qty: Number(m[1]) * Number(m[2]), unit: m[3] };

  // 1 (12 oz.) / 1 (400g) can
  m = text.match(/^\d+\s*\(\s*(\d+(?:\.\d+)?)\s*(kg|g|gr|grams?|ml|l|litres?|liters?|oz|lb|lbs)\b/);
  if (m) return { qty: Number(m[1]), unit: m[2] };

  m = text.match(/^(\d+(?:\.\d+)?)\s*(.*)$/);
  if (!m) {
    if (NO_AMOUNT.test(text)) return { qty: 0, unit: text };
    const token = text.split(/[^a-z0-9.]+/).find(Boolean) ?? "";
    return { qty: 0, unit: token };
  }

  let qty = Number(m[1]);
  let tail = m[2].trim();

  if (/^cm\b/.test(tail)) return { qty, unit: "cm" };

  // "400ml can" -> qty 400 ml
  const embedded = tail.match(/(\d+(?:\.\d+)?)\s*(kg|g|gr|grams?|ml|l|litres?|liters?|oz|lb|lbs)\b/);
  if (embedded && !m[1]) {
    qty *= Number(embedded[1]);
    tail = embedded[2];
  } else {
    const tokens = tail.split(/[^a-z0-9.]+/).filter(Boolean);
    const known = tokens.find(
      (t) => MASS[t] || VOLUME[t] || COUNT_GRAMS[t] || t === "cm"
    );
    if (known) tail = known;
  }

  if (!qty) qty = 1;
  return { qty, unit: tail };
}

function toGrams(slug: string, measure: { qty: number; unit: string }): number | null {
  let { qty, unit } = measure;
  const u = unit.replace(/\.$/, "");
  if (qty === 0 && COUNT_GRAMS[u]) qty = 1;
  if (u === "cm") return qty * 10;
  if (qty === 0) {
    return TO_SERVE_GRAMS[slug] ?? (PIECE_GRAMS[slug] ?? 50);
  }
  if (MASS[u]) return qty * MASS[u];
  if (VOLUME[u]) return qty * VOLUME[u] * (DENSITY[slug] ?? 1);
  if (COUNT_GRAMS[u]) {
    if (u.startsWith("clove") && slug !== "bawang-putih") return qty * 30;
    return qty * COUNT_GRAMS[u];
  }
  const perPiece = PIECE_GRAMS[slug];
  if (perPiece) return qty * perPiece;
  return null;
}

function convert(ingredientUnit: string, slug: string, measureRaw: string): Converted {
  const measure = parseMeasure(measureRaw);
  const grams = toGrams(slug, measure);
  if (grams === null) return null;

  const target = ingredientUnit;
  if (target === "gram" || target === "ml") {
    return { qty: Math.max(0.1, Math.round(grams * 10) / 10), note: measureRaw.trim() };
  }
  const divisor = UNIT_GRAMS_BY_SLUG[slug]?.[target] ?? UNIT_GRAMS[target];
  if (!divisor) return null;
  const qty = grams / divisor;
  if (qty <= 0) return null;
  return {
    qty: Math.max(0.1, Math.round(qty * 100) / 100),
    note: measureRaw.trim(),
  };
}

type MappedIngredient = {
  slug: string;
  quantity: number;
  unitNote: string;
};

function resolveSlug(norm: string, measure: string): string | null {
  if (norm === "pepper") {
    return /red|green|yellow|bell/i.test(measure) ? "paprika-merah" : "lada-hitam-bubuk";
  }
  return INGREDIENT_MAP[norm] ?? null;
}

function mapMeal(detail: MealDetail): {
  mapped: MappedIngredient[];
  skippedMinor: string[];
  blocked: string[];
} {
  const bySlug = new Map<string, { quantity: number; notes: string[] }>();
  const skippedMinor: string[] = [];
  const blocked: string[] = [];

  for (let i = 1; i <= 20; i++) {
    const rawName = detail[`strIngredient${i}`];
    const rawMeasure = detail[`strMeasure${i}`] ?? "";
    if (!rawName || !rawName.trim()) continue;
    const norm = normalizeName(rawName);
    const slug = resolveSlug(norm, rawMeasure);
    if (!slug) {
      if (MINOR_SKIP.has(norm)) skippedMinor.push(rawName.trim());
      else blocked.push(rawName.trim());
      continue;
    }
    const converted = convert("gram", slug, rawMeasure);
    if (!converted) {
      if (MINOR_SKIP.has(norm)) skippedMinor.push(rawName.trim());
      else blocked.push(`${rawName.trim()} (${rawMeasure || "?"})`);
      continue;
    }
    const prev = bySlug.get(slug);
    if (prev) {
      prev.quantity += converted.qty;
      if (converted.note) prev.notes.push(converted.note);
    } else {
      bySlug.set(slug, {
        quantity: converted.qty,
        notes: converted.note ? [converted.note] : [],
      });
    }
  }

  return {
    mapped: Array.from(bySlug.entries()).map(([slug, v]) => ({
      slug,
      quantity: Math.round(v.quantity * 10) / 10,
      unitNote: v.notes.join("; "),
    })),
    skippedMinor,
    blocked,
  };
}

function splitSteps(instructions: string): string[] {
  const lines = instructions
    .split(/\r?\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (lines.length > 1) return lines;
  const sentences = instructions
    .split(/(?<=[.!?])\s+(?=[A-Z0-9])/)
    .map((s) => s.trim())
    .filter(Boolean);
  const steps: string[] = [];
  for (let i = 0; i < sentences.length; i += 2) {
    steps.push(sentences.slice(i, i + 2).join(" "));
  }
  return steps.length ? steps : [instructions.trim()];
}

function inferProtein(slugs: string[]): string {
  if (slugs.some((s) => s.startsWith("udang"))) return "Udang";
  if (
    slugs.some(
      (s) =>
        s.startsWith("ikan") ||
        s.startsWith("tuna") ||
        s.startsWith("sarden") ||
        s.startsWith("teri")
    )
  )
    return "Ikan";
  if (slugs.includes("daging-ayam-ras")) return "Ayam";
  if (
    slugs.some(
      (s) => s.startsWith("daging-sapi") || s === "bakso-sapi" || s === "ati-ampela"
    )
  )
    return "Sapi";
  if (slugs.includes("telur-ayam-ras")) return "Telur";
  if (slugs.includes("tahu-putih") || slugs.includes("tempe-papan"))
    return "Tahu Tempe";
  return "Sayur";
}

function hasMeat(slugs: string[]): boolean {
  return slugs.some(
    (s) =>
      s === "daging-ayam-ras" ||
      s.startsWith("daging-sapi") ||
      s.startsWith("udang") ||
      s.startsWith("ikan") ||
      s === "tuna-kaleng" ||
      s === "sarden-kaleng" ||
      s === "teri-medan" ||
      s === "bakso-sapi" ||
      s === "sosis-ayam-siap-masak" ||
      s === "ati-ampela"
  );
}

function estimateBaseServings(meal: MealDetail, mapped: MappedIngredient[]): number {
  const explicit =
    meal.strInstructions.match(/\bserves?\s+(\d+)\b/i) ??
    meal.strMeal.match(/\b(\d+)\s+servings?\b/i);
  if (explicit) return Math.max(2, Math.min(12, Number(explicit[1])));

  let proteinGrams = 0;
  for (const it of mapped) {
    if (
      it.slug === "daging-ayam-ras" ||
      it.slug.startsWith("daging-sapi") ||
      it.slug === "udang-segar" ||
      it.slug === "ikan-kembung" ||
      it.slug === "sosis-ayam-siap-masak"
    ) {
      proteinGrams += it.quantity;
    } else if (it.slug === "ikan-nila") {
      proteinGrams += it.quantity * 400;
    }
  }
  if (proteinGrams >= 800) {
    return Math.max(4, Math.min(8, Math.round(proteinGrams / 200)));
  }
  return 4;
}

function titleKey(raw: string): string {
  return raw
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w && !["kos", "dan", "with", "the"].includes(w))
    .map((w) => (w === "mee" ? "mie" : w === "kari" ? "curry" : w))
    .sort()
    .join("");
}

function categoryConsistent(category: string, slugs: string[]): boolean {
  const cat = category.toLowerCase();
  const hasChicken = slugs.includes("daging-ayam-ras");
  const hasBeef = slugs.some((s) => s.startsWith("daging-sapi"));
  const hasSeafood = slugs.some(
    (s) =>
      s.startsWith("udang") ||
      s.startsWith("ikan") ||
      s === "tuna-kaleng" ||
      s === "sarden-kaleng" ||
      s === "teri-medan"
  );
  const animalMeat =
    hasChicken || hasBeef || hasSeafood || slugs.includes("sosis-ayam-siap-masak");
  if (cat === "chicken") return hasChicken;
  if (cat === "beef") return hasBeef;
  if (cat === "seafood") return hasSeafood;
  if (cat === "vegetarian") return !animalMeat;
  if (cat === "vegan")
    return (
      !animalMeat &&
      ![
        "telur-ayam-ras",
        "susu-uht",
        "keju-cheddar",
        "keju-mozzarella",
        "krim-masak",
        "mentega",
        "yogurt-plain",
        "madu",
        "saus-ikan",
        "saus-tiram-sachet",
        "terasi-udang-sachet",
      ].some((s) => slugs.includes(s))
    );
  return true;
}

async function loadCache(): Promise<Record<string, unknown>> {
  try {
    return JSON.parse(await fs.readFile(CACHE_PATH, "utf8"));
  } catch {
    return {};
  }
}

async function ensureIngredients() {
  for (const item of EXTRA_INGREDIENTS) {
    await prisma.ingredient.upsert({
      where: { slug: item.slug },
      create: {
        ...item,
        priceSourceName: "Estimasi pasar modern (bahan impor)",
        isVerifiedPrice: false,
        isShrimpMeat: false,
        isShrimpDerivative: false,
      },
      update: {},
    });
  }
}

async function main() {
  await fs.mkdir(".tmp", { recursive: true });
  await fs.mkdir(IMAGE_DIR, { recursive: true });
  if (WRITE) await ensureIngredients();

  const cache = await loadCache();
  const saveCache = async () => fs.writeFile(CACHE_PATH, JSON.stringify(cache));

  async function fetchJson<T>(url: string): Promise<T> {
    if (cache[url]) return cache[url] as T;
    await new Promise((r) => setTimeout(r, 250));
    const res = await fetch(url, {
      headers: { "User-Agent": "WinnieCook/1.0 (local meal planner)" },
    });
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    const json = (await res.json()) as T;
    cache[url] = json;
    await saveCache();
    return json;
  }

  const rows = await prisma.ingredient.findMany({
    select: { id: true, slug: true, unit: true },
  });
  const bySlug = new Map(rows.map((r) => [r.slug, r]));

  const existingRows = await prisma.recipe.findMany({
    select: { title: true, slug: true },
  });
  const existingTitleKeys = new Set(
    existingRows
      .filter((r) => !r.slug.startsWith("mealdb-"))
      .map((r) => titleKey(r.title))
  );

  const selected: Array<{
    detail: MealDetail;
    mapped: MappedIngredient[];
    image: string;
    score: number;
  }> = [];

  for (const area of AREAS) {
    const filter = await fetchJson<{
      meals: Array<{ idMeal: string; strMeal: string }> | null;
    }>(`https://www.themealdb.com/api/json/v1/1/filter.php?a=${area}`);

    const list = (filter.meals ?? []).filter((m) => m.idMeal);
    const eligible: typeof selected = [];

    for (const item of list) {
      const detail = await fetchJson<{ meals: MealDetail[] | null }>(
        `https://www.themealdb.com/api/json/v1/1/lookup.php?i=${item.idMeal}`
      );
      const meal = detail.meals?.[0];
      if (!meal) continue;
      if (!ALLOWED_CATEGORIES.has(meal.strCategory.toLowerCase())) continue;

      const { mapped, blocked, skippedMinor } = mapMeal(meal);
      if (VERBOSE && blocked.length) {
        console.log(
          `  x ${meal.strMeal}: ${blocked.slice(0, 4).join(", ")}`
        );
      }
      if (blocked.length > 0) continue;
      if (mapped.length < 3) continue;
      if (!categoryConsistent(meal.strCategory, mapped.map((m) => m.slug))) {
        if (VERBOSE) console.log(`  x ${meal.strMeal}: kategori tidak cocok`);
        continue;
      }
      const key = titleKey(meal.strMeal);
      if (
        existingTitleKeys.has(key) ||
        selected.some((s) => titleKey(s.detail.strMeal) === key)
      ) {
        if (VERBOSE) console.log(`  x ${meal.strMeal}: duplikat judul`);
        continue;
      }

      // Rekalkulasi ukuran sesuai unit asli bahan di DB.
      const finalMapped: MappedIngredient[] = [];
      let ok = true;
      for (let i = 1; i <= 20; i++) {
        const rawName = meal[`strIngredient${i}`];
        const rawMeasure = meal[`strMeasure${i}`] ?? "";
        if (!rawName || !rawName.trim()) continue;
        const slug = resolveSlug(normalizeName(rawName), rawMeasure);
        if (!slug) continue;
        const ing = bySlug.get(slug);
        if (!ing) {
          ok = false;
          break;
        }
        const converted = convert(ing.unit, slug, rawMeasure);
        if (!converted) {
          ok = false;
          break;
        }
        const prev = finalMapped.find((m) => m.slug === slug);
        if (prev) {
          prev.quantity = Math.round((prev.quantity + converted.qty) * 10) / 10;
          if (converted.note) prev.unitNote = `${prev.unitNote}; ${converted.note}`;
        } else {
          finalMapped.push({
            slug,
            quantity: converted.qty,
            unitNote: converted.note,
          });
        }
      }
      if (!ok) continue;

      eligible.push({
        detail: meal,
        mapped: finalMapped,
        image: meal.strMealThumb,
        score: mapped.length - skippedMinor.length * 0.35,
      });
    }

    eligible.sort((a, b) => b.score - a.score);
    selected.push(...eligible.slice(0, PER_AREA));
    console.log(
      `[${area}] total ${list.length}, layak ${eligible.length}, dipilih ${Math.min(eligible.length, PER_AREA)}`
    );
  }

  console.log(`\nKandidat siap: ${selected.length}`);
  for (const sel of selected) {
    console.log(
      `- ${sel.detail.strMeal} (${sel.detail.strArea}/${sel.detail.strCategory}) bahan=${sel.mapped.length}`
    );
  }

  if (!WRITE) {
    console.log("\nDry-run selesai. Tambahkan --write untuk impor.");
    await prisma.$disconnect();
    return;
  }

  const credits: string[] = [];
  let imported = 0;

  for (const sel of selected) {
    const meal = sel.detail;
    const slug = `mealdb-${meal.idMeal}`;
    const ingredientRows = [];
    for (const m of sel.mapped) {
      const ing = bySlug.get(m.slug);
      if (!ing) continue;
      ingredientRows.push({
        ingredientId: ing.id,
        quantity: m.quantity,
        unitNote: m.unitNote,
        isOptional: false,
      });
    }
    if (ingredientRows.length < 3) continue;

    const slugs = sel.mapped.map((m) => m.slug);
    const steps = splitSteps(meal.strInstructions);
    const ovenOnly = /\boven\b|bake|baking/i.test(meal.strInstructions);
    const airFryer = /air fryer/i.test(meal.strInstructions);
    const shrimp = slugs.some((s) => s.startsWith("udang"));
    const meat = hasMeat(slugs);
    const protein = inferProtein(slugs);
    const animalProducts = [
      "telur-ayam-ras",
      "susu-uht",
      "keju-cheddar",
      "keju-mozzarella",
      "krim-masak",
      "mentega",
      "yogurt-plain",
      "madu",
      "saus-ikan",
      "saus-tiram-sachet",
      "terasi-udang-sachet",
    ];
    const veganOk = !meat && !slugs.some((s) => animalProducts.includes(s));
    const eatingStyles = meat
      ? ["Meat-based"]
      : veganOk
        ? ["Meat-based", "Vegetarian", "Vegan"]
        : ["Meat-based", "Vegetarian"];

    const imgPath = path.join(IMAGE_DIR, `${slug}.jpg`);
    let imageOk = true;
    try {
      const res = await fetch(sel.image, {
        headers: { "User-Agent": "WinnieCook/1.0" },
      });
      if (!res.ok) throw new Error(`img ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      const isJpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
      if (!isJpeg || buf.length < 10000) throw new Error("bukan jpeg/terlalu kecil");
      await fs.writeFile(imgPath, buf);
    } catch (err) {
      console.warn(`  ! gambar gagal ${slug}: ${(err as Error).message}`);
      imageOk = false;
    }

    const data = {
      title: meal.strMeal,
      description: `${meal.strMeal} khas ${AREA_LABEL[meal.strArea] ?? meal.strArea}, diimpor dari TheMealDB.`,
      sourceInspiration: `TheMealDB · https://www.themealdb.com/meal/${meal.idMeal}`,
      cuisine: AREA_LABEL[meal.strArea] ?? meal.strArea,
      isPublished: true,
      proteinType: protein,
      baseServings: estimateBaseServings(meal, sel.mapped),
      prepMinutes: 15,
      cookMinutes: 30,
      noFridgeSafe: true,
      shelfLifeHoursAc: 8,
      storageMethod:
        "Simpan di wadah tertutup dan habiskan di hari yang sama, atau simpan di kulkas untuk besok.",
      reheatGuide: "Panaskan di wajan atau microwave hingga panas merata.",
      freshSideSuggestion: "Tambahkan lalapan atau sayur segar saat disajikan.",
      stepsJson: JSON.stringify(steps),
      hasShrimpMeat: shrimp,
      hasShrimpDerivative: false,
      eatingStylesJson: JSON.stringify(eatingStyles),
      dietTagsJson: JSON.stringify(["Seimbang"]),
      requiredToolsJson: JSON.stringify(
        airFryer
          ? ["Air Fryer"]
          : ovenOnly
            ? ["Oven"]
            : ["Kompor & Wajan"]
      ),
      allergenTagsJson: JSON.stringify(
        [
          shrimp ? "Udang" : null,
          slugs.includes("kacang-tanah-kupas") ? "Kacang" : null,
          slugs.includes("telur-ayam-ras") ? "Telur" : null,
          slugs.includes("susu-uht") ||
          slugs.includes("keju-cheddar") ||
          slugs.includes("keju-mozzarella") ||
          slugs.includes("krim-masak")
            ? "Susu"
            : null,
          slugs.includes("tepung-terigu") || slugs.includes("mie-telur")
            ? "Gluten"
            : null,
        ].filter(Boolean)
      ),
    };

    await prisma.recipe.upsert({
      where: { slug },
      create: {
        ...data,
        slug,
        ingredients: { create: ingredientRows },
      },
      update: {
        ...data,
        ingredients: { deleteMany: {}, create: ingredientRows },
      },
    });

    credits.push(`${slug} | TheMealDB | ${sel.image}`);
    imported++;
    console.log(`  ✓ ${slug} — ${meal.strMeal}${imageOk ? "" : " (tanpa gambar)"}`);
  }

  if (credits.length) {
    let existing = "";
    try {
      existing = await fs.readFile(CREDIT_PATH, "utf8");
    } catch {
      existing = "";
    }
    const lines = new Set(existing.split(/\r?\n/).filter(Boolean));
    for (const line of credits) lines.add(line);
    await fs.writeFile(CREDIT_PATH, `${Array.from(lines).join("\n")}\n`, "utf8");
  }

  console.log(`\nSelesai. ${imported} resep diimpor.`);
  await prisma.$disconnect();
}

export { MINOR_SKIP, INGREDIENT_MAP, normalizeName, resolveSlug as resolveMealdbSlug };

if (process.env.IMPORT_SKIP_MAIN !== "1") {
  main().catch(async (err) => {
    console.error(err);
    await prisma.$disconnect();
    process.exit(1);
  });
}
