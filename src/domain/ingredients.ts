import type { Unit } from '../data/types';
import { convert } from '../lib/units';

export const GROCERY_CATEGORIES = [
  'Vegetables', 'Fruit', 'Dairy & eggs', 'Grains & flour', 'Dals & beans', 'Spices & masala',
  'Oils & ghee', 'Packaged & snacks', 'Tea, coffee & drinks', 'Meat & fish', 'Cleaning & home', 'Other',
] as const;

export interface CatalogueItem {
  key: string; name: string; category: string; unit: Unit; buyQty: number;
  aliases: string[][]; basic: boolean;
  /** Typical grams for one piece or one bunch, to compare "2 onions" with "1 kg". */
  piece?: number; bunch?: number;
}

const words = (s: string) => s.toLowerCase().replace(/\(.*?\)/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').filter(Boolean).map(singular);
function singular(w: string): string {
  if (w.length < 4 || w.endsWith('ss')) return w;
  if (w.endsWith('oes') || w.endsWith('ches') || w.endsWith('shes')) return w.slice(0, -2);
  if (w.endsWith('chillies') || w.endsWith('chilies') || w.endsWith('chilli')) return 'chilli';
  if (w === 'chili') return 'chilli';
  if (w === 'leaves') return 'leaf';
  if (w.endsWith('ies')) return `${w.slice(0, -3)}y`;
  return w.endsWith('s') ? w.slice(0, -1) : w;
}

// key | name | unit | buy quantity | other names | grams per piece (p) or bunch (b); * marks a basic that is assumed to be in the kitchen
const SOURCE: Record<string, string> = {
  Vegetables: `
onion|Onion|kg|2|pyaz,pyaaz,kanda|p100
tomato|Tomato|kg|1|tamatar|p80
potato|Potato|kg|2|aloo,alu,batata|p120
ginger|Ginger|g|100|adrak|p40
garlic|Garlic|g|200|lahsun,lasun|p40
green-chilli|Green chilli|g|100|hari mirch|p4
coriander-leaves|Coriander leaves|bunch|1|hara dhania,dhania patta,dhaniya,dhania,kothimbir,fresh coriander,cilantro|b100
mint|Mint|bunch|1|pudina,mint leaf|b80
curry-leaves|Curry leaves|bunch|1|kadi patta,curry patta|b30
lemon|Lemon|pcs|4|nimbu,lime|p50
cauliflower|Cauliflower|pcs|1|gobi,gobhi,phool gobi|p600
cabbage|Cabbage|pcs|1|patta gobi,patta gobhi|p700
carrot|Carrot|g|500|gajar|p70
peas|Green peas|g|500|matar,mutter,pea|
beans|French beans|g|250|bean|
capsicum|Capsicum|g|250|shimla mirch,bell pepper|p120
okra|Okra|g|500|bhindi,lady finger,ladyfinger|p12
brinjal|Brinjal|g|500|baingan,eggplant,aubergine|p250
bottle-gourd|Bottle gourd|pcs|1|lauki,doodhi,dudhi,ghiya|p700
bitter-gourd|Bitter gourd|g|500|karela|p80
spinach|Spinach|bunch|1|palak|b250
fenugreek-leaves|Fenugreek leaves|bunch|1|methi,methi leaf|b200
radish|Radish|g|500|mooli|p150
cucumber|Cucumber|g|500|kheera,kakdi|p200
beetroot|Beetroot|g|500|chukandar|p120
mushroom|Mushroom|g|200||
sweet-corn|Sweet corn|g|200|corn,makai|
pumpkin|Pumpkin|g|500|kaddu|
drumstick|Drumstick|g|250|sahjan|p40`,
  Fruit: `
banana|Banana|pcs|6|kela|p120
apple|Apple|kg|1|seb|p180
mango|Mango|kg|1|aam|p250
coconut|Fresh coconut|pcs|1|coconut,nariyal,grated coconut|p300
papaya|Papaya|pcs|1|papita|
orange|Orange|kg|1|santra|p150
grapes|Grapes|g|500|angoor|
pomegranate|Pomegranate|pcs|2|anar|`,
  'Dairy & eggs': `
milk|Milk|L|1|doodh,dudh|
curd|Curd|g|400|dahi,yogurt,yoghurt|
paneer|Paneer|g|200|cottage cheese|
butter|Butter|g|100|makhan|
cream|Fresh cream|ml|200|cream,malai|
cheese|Cheese|g|200||
buttermilk|Buttermilk|ml|500|chaas,chhachh|
condensed-milk|Condensed milk|g|400|milkmaid|
egg|Egg|pcs|12|anda|p50`,
  'Grains & flour': `
atta|Atta|kg|5|wheat flour,gehu atta|
rice|Rice|kg|5|chawal,basmati,sona masoori|
maida|Maida|kg|1|all purpose flour,refined flour|
besan|Besan|g|500|gram flour,chickpea flour|
sooji|Sooji|g|500|suji,rava,semolina,rawa|
poha|Poha|g|500|flattened rice,chivda,aval|
rice-flour|Rice flour|g|500|chawal atta|
idli-batter|Idli dosa batter|g|1000|dosa batter,idli batter,batter|
bread|Bread|packet|1|pav,bun,pao|
oats|Oats|g|500||
vermicelli|Vermicelli|g|400|sevai,seviyan,semiya|
sabudana|Sabudana|g|500|sago,tapioca pearl|
dalia|Dalia|g|500|broken wheat|
ragi|Ragi flour|g|500|nachni,ragi atta,ragi|
corn-flour|Corn flour|g|100|cornflour,corn starch|`,
  'Dals & beans': `
toor-dal|Toor dal|kg|1|arhar dal,tuvar dal,tur dal,arhar,toor|
moong-dal|Moong dal|kg|1|mung dal,yellow moong dal|
whole-moong|Whole moong|g|500|sabut moong,green moong,moong|
masoor-dal|Masoor dal|kg|1|red lentil,masoor|
chana-dal|Chana dal|g|500|bengal gram|
urad-dal|Urad dal|g|500|urad|
whole-urad|Whole black urad|g|500|kali dal,black urad dal,sabut urad,black urad|
rajma|Rajma|g|500|kidney bean|
kabuli-chana|Kabuli chana|g|500|chole,chickpea,chhole,white chana|
kala-chana|Kala chana|g|500|black chana,black chickpea|
lobia|Lobia|g|500|chawli,black eyed pea,black eyed bean|
soya-chunks|Soya chunks|g|200|soya chunk,nutrela,meal maker|
peanuts|Peanuts|g|250|moongphali,groundnut,singdana|`,
  'Spices & masala': `
salt|Salt|kg|1|namak|*
turmeric|Turmeric|g|200|haldi,haldi powder,turmeric powder|*
red-chilli-powder|Red chilli powder|g|200|lal mirch,lal mirch powder,mirchi powder,kashmiri mirch,chilli powder|*
coriander-powder|Coriander powder|g|200|dhania powder,dhaniya powder|*
cumin|Cumin|g|100|jeera,cumin seed,jeera powder,cumin powder,zeera|*
mustard-seeds|Mustard seeds|g|100|rai,sarson,mustard seed,mustard|*
garam-masala|Garam masala|g|100||*
asafoetida|Hing|g|50|asafoetida|*
black-pepper|Black pepper|g|100|kali mirch,pepper,pepper powder,black pepper powder|*
whole-spices|Whole spices|g|100|cardamom,elaichi,clove,laung,cinnamon,dalchini,bay leaf,tej patta,khada masala|*
dry-red-chilli|Dry red chilli|g|100|sukhi lal mirch,red chilli whole|*
sugar|Sugar|kg|2|cheeni,shakkar|*
kasuri-methi|Kasuri methi|g|25|dried fenugreek|*
fenugreek-seeds|Fenugreek seeds|g|100|methi dana,methi seed|*
ajwain|Ajwain|g|100|carom seed|*
fennel|Fennel|g|100|saunf,fennel seed|*
amchur|Amchur|g|100|dry mango powder,mango powder,aamchur powder|*
chaat-masala|Chaat masala|g|100||*
sambar-powder|Sambar powder|g|100|sambar masala,sambhar powder,sambhar masala|
rasam-powder|Rasam powder|g|100|rasam masala|
chole-masala|Chole masala|g|100|chana masala,chhole masala|
pav-bhaji-masala|Pav bhaji masala|g|100||
biryani-masala|Biryani masala|g|100||
ginger-garlic-paste|Ginger garlic paste|g|200|adrak lahsun paste|
tamarind|Tamarind|g|200|imli,tamarind paste|
jaggery|Jaggery|g|500|gur,gud,jaggery powder|
cashews|Cashews|g|250|kaju|
almonds|Almonds|g|250|badam|
raisins|Raisins|g|250|kishmish|
sesame|Sesame seeds|g|100|til,white til|
desiccated-coconut|Dry coconut|g|200|desiccated coconut,kopra|`,
  'Oils & ghee': `
oil|Cooking oil|L|1|oil,mustard oil,sunflower oil,groundnut oil,refined oil,tel,olive oil,rice bran oil|*
ghee|Ghee|ml|500|desi ghee,cow ghee|*`,
  'Packaged & snacks': `
noodles|Noodles|packet|4|maggi,instant noodle|
pasta|Pasta|g|500|macaroni|
tomato-ketchup|Tomato ketchup|g|500|ketchup,tomato sauce|
soy-sauce|Soy sauce|ml|200|soya sauce|
vinegar|Vinegar|ml|500|sirka|
coconut-milk|Coconut milk|ml|200||
biscuits|Biscuits|packet|2|cookie|
papad|Papad|packet|1|appalam|
pickle|Pickle|g|500|achar,mango pickle,lemon pickle|
namkeen|Namkeen|packet|1|bhujia,mixture|
sev|Sev|g|200||
puffed-rice|Puffed rice|g|250|murmura,kurmura,mamra|
tamarind-chutney|Tamarind chutney|g|200|imli chutney,meethi chutney|
baking-powder|Baking powder|g|100||
eno|Fruit salt|packet|2|eno|
jam|Jam|g|500||`,
  'Tea, coffee & drinks': `
tea|Tea|g|500|chai,tea leaf,chai patti,tea powder|
coffee|Coffee|g|100|coffee powder|
juice|Juice|L|1|orange juice,mango juice|`,
  'Meat & fish': `
chicken|Chicken|g|500|murgh|
mutton|Mutton|g|500|lamb,gosht|
fish|Fish|g|500|machli,rohu,surmai,pomfret|
prawns|Prawns|g|250|shrimp,jhinga|`,
  'Cleaning & home': `
detergent|Detergent|kg|1|washing powder,surf excel,laundry detergent,surf|
dishwash|Dishwash|ml|500|vim,dish soap,dishwash gel,dishwash bar,lemon dishwash gel|
bath-soap|Bath soap|pcs|4|soap,bathing soap|
handwash|Handwash|ml|500|hand wash|
shampoo|Shampoo|ml|200||
toothpaste|Toothpaste|pcs|1|colgate|
floor-cleaner|Floor cleaner|L|1|lizol,phenyl|
toilet-cleaner|Toilet cleaner|ml|500|harpic|
tissue|Tissues|packet|1|tissue paper,toilet paper,tissue roll|
garbage-bags|Garbage bags|packet|1|dustbin bag,bin bag|
matchbox|Matchbox|pcs|5|match|
agarbatti|Agarbatti|packet|1|incense,incense stick|
gas-cylinder|Gas cylinder|pcs|1|lpg,lpg cylinder|`,
};

export const CATALOGUE: CatalogueItem[] = Object.entries(SOURCE).flatMap(([category, lines]) =>
  lines.trim().split('\n').map((line) => {
    const [key, name, unit, buy, other, flag] = line.split('|');
    return {
      key, name, category, unit: unit as Unit, buyQty: Number(buy), basic: flag === '*',
      aliases: [name, ...other.split(',')].filter(Boolean).map(words),
      piece: flag.startsWith('p') ? Number(flag.slice(1)) : undefined,
      bunch: flag.startsWith('b') ? Number(flag.slice(1)) : undefined,
    };
  }));
const BY_KEY = new Map(CATALOGUE.map((c) => [c.key, c]));
export const catalogueItem = (key: string) => BY_KEY.get(key);

/** Words that turn an ingredient into a different thing: tomato soup is not tomato. */
const CHANGERS = new Set(words(`soup sauce ketchup chips juice powder pickle achar chocolate biscuit cake soap shampoo oil seed masala
  papad noodle jam flour paste puree ice shake candy chutney cooker peeler gel cleaner bhujia namkeen batter milk cream dal leaf starch
  butter water syrup spread essence vinegar salt chilli wafer cookie bread handwash detergent dishwash mix kheer curry pasta tea coffee papdi`));

const cache = new Map<string, string>();
/** What a grocery or ingredient name refers to, whichever common name was used. Unknown names keep their own key. */
export function ingredientKey(name: string): string {
  const hit = cache.get(name);
  if (hit) return hit;
  const w = words(name);
  let best: { key: string; size: number; end: number } | null = null;
  for (const c of CATALOGUE) for (const a of c.aliases) {
    if (!a.every((t) => w.includes(t))) continue;
    if (w.some((t) => CHANGERS.has(t) && !a.includes(t))) continue;
    const end = Math.max(...a.map((t) => w.lastIndexOf(t)));
    if (!best || a.length > best.size || (a.length === best.size && end > best.end)) best = { key: c.key, size: a.length, end };
  }
  const key = best?.key ?? `~${w.join(' ')}`;
  cache.set(name, key);
  return key;
}

/** Converts using typical piece weights where needed. Weight and volume are treated alike (1 ml ≈ 1 g). */
export function convertItem(key: string, qty: number, from: Unit, to: Unit): number | null {
  const direct = convert(qty, from, to);
  if (direct !== null) return direct;
  const c = BY_KEY.get(key);
  const perPiece = c?.piece, perBunch = c?.bunch;
  const grams = convert(qty, from, 'g') ?? convert(qty, from, 'ml')
    ?? (perPiece && convert(qty, from, 'pcs') !== null ? convert(qty, from, 'pcs')! * perPiece : null)
    ?? (perBunch && from === 'bunch' ? qty * perBunch : null);
  if (grams === null) return null;
  const direct2 = convert(grams, 'g', to) ?? convert(grams, 'ml', to);
  if (direct2 !== null) return direct2;
  if (perPiece && convert(1, 'pcs', to) !== null) return convert(grams / perPiece, 'pcs', to);
  if (perBunch && to === 'bunch') return grams / perBunch;
  return null;
}
