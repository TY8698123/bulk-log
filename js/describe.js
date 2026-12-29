// Works out what "2 eggs, toast and a latte" is, on the phone itself: no AI, no
// account, no signal needed. Foods come from the person's own list, the built-in
// list, and the USDA survey foods in data/usda.json.
import { FOODS } from './foods.js';

/* ---------- words ---------- */
const PLAIN = { eggs: 'egg', fries: 'fries', yoghurt: 'yogurt', yoghurts: 'yogurt', prawn: 'shrimp', prawns: 'shrimp', omelette: 'omelet', omelettes: 'omelet', mince: 'ground', minced: 'ground', donut: 'doughnut', donuts: 'doughnut', chilli: 'chili', toasted: 'toast', aubergine: 'eggplant', courgette: 'zucchini', wholemeal: 'wheat', wholewheat: 'wheat', wholegrain: 'wheat', broiled: 'grilled', veg: 'vegetable', veggie: 'vegetable', veggies: 'vegetable', choc: 'chocolate', oatmeal: 'oatmeal', leaves: 'leaf', molasses: 'molasses', hummus: 'hummus', cookies: 'cookie', brownies: 'brownie', smoothies: 'smoothie', asparagus: 'asparagus', couscous: 'couscous', swiss: 'swiss' };
export function stem(w) {
  if (PLAIN[w]) return PLAIN[w];
  if (w.length > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y';
  if (w.length > 4 && /(sh|ch|x|ss|to)es$/.test(w)) return w.slice(0, -2);
  return w.length > 3 && /[^su]s$/.test(w) ? w.slice(0, -1) : w;
}
const FILLER = new Set('a an the of and or with some my in on for from to as i had ate drank eat just about around plus then nfs ns made type not also at by is was few bit x convenience store homemade fresh meal breakfast'.split(' '));
export const wordsOf = t => (t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z]+|\d+%?|[^\x00-\x7f]+/g) || []).filter(w => !FILLER.has(w)).map(stem);

// What people say -> the USDA entry (or built-in food id, with #) that is meant.
export const SAID = {
  toast: 'Bread, white, toasted', 'white toast': 'Bread, white, toasted', bread: 'Bread, white', 'white bread': 'Bread, white', 'brown bread': 'Bread, whole wheat', 'whole wheat bread': 'Bread, whole wheat',
  rice: '#rice', 'white rice': '#rice', 'steamed rice': '#rice', 'brown rice': 'Rice, brown, cooked, NS as to fat', 'fried rice': 'Rice, fried, NFS', 'egg fried rice': 'Rice, fried, meatless', 'chicken fried rice': 'Rice, fried, with chicken', 'shrimp fried rice': 'Rice, fried, with shrimp',
  egg: '#egg', 'boiled egg': '#egg', 'hard boiled egg': '#egg', 'soft boiled egg': '#egg', 'poached egg': '#egg', 'fried egg': 'Egg, whole, fried with oil', 'scrambled egg': 'Egg omelet or scrambled egg, NS as to fat', 'egg scrambled': 'Egg omelet or scrambled egg, NS as to fat', 'egg fried': 'Egg, whole, fried with oil', omelet: 'Egg omelet or scrambled egg, NS as to fat', 'egg white': 'Egg, white, cooked, no added fat',
  coffee: 'Coffee, brewed', 'black coffee': 'Coffee, brewed', americano: 'Coffee, brewed', latte: 'Coffee, Latte', 'cafe latte': 'Coffee, Latte', 'iced latte': 'Coffee, Iced Latte', cappuccino: 'Coffee, Cappuccino', 'flat white': 'Coffee, Latte', mocha: 'Coffee, Cafe Mocha', espresso: 'Coffee, espresso', 'coffee with milk': 'Coffee, cafe con leche', 'matcha latte': 'Coffee, Latte', 'chai latte': 'Coffee, Latte, flavored',
  tea: 'Tea, hot, leaf, black', 'green tea': 'Tea, hot, leaf, green', 'milk tea': '#milktea', 'hot milk tea': '#milktea', 'iced milk tea': '#icedmilktea', 'bubble tea': 'Tea, bubble', 'boba tea': 'Tea, bubble', boba: 'Tea, bubble', 'pearl milk tea': 'Tea, bubble',
  milk: '#milk', 'whole milk': '#milk', 'full cream milk': '#milk', 'skim milk': 'Milk, fat free (skim)', 'low fat milk': 'Milk, low fat (1%)', 'oat milk': 'Non-dairy milk, NFS', 'almond milk': 'Almond milk, sweetened', 'soy milk': '#soymilk', 'chocolate milk': '#chocmilk', 'soya milk': '#soymilk',
  juice: 'Fruit juice, NFS', 'orange juice': '#oj', oj: '#oj', 'apple juice': 'Apple juice, 100%', coke: 'Soft drink, cola', cola: 'Soft drink, cola', pepsi: 'Soft drink, cola', 'coca cola': 'Soft drink, cola', 'diet coke': 'Soft drink, cola, diet', 'coke zero': 'Soft drink, cola, diet', sprite: 'Soft drink, fruit flavored, caffeine free', beer: 'Beer', wine: 'Wine, table, red', 'red wine': 'Wine, table, red', 'white wine': 'Wine, table, white', milkshake: 'Milk shake, home recipe, chocolate', smoothie: 'Fruit smoothie, NFS',
  oat: '#oats', 'quick oat': '#oats', 'quaker oat': '#oats', 'quaker quick oat': '#oats', 'rolled oat': '#oats', porridge: 'Oatmeal, NFS', oatmeal: 'Oatmeal, NFS', cereal: 'Cereal, ready-to-eat, NFS', granola: 'Cereal, granola', cornflake: 'Cereal, corn flakes, plain', muesli: 'Cereal, granola', 'protein shake': '#whey', whey: '#whey', 'whey protein': '#whey', 'protein powder': '#whey', 'protein bar': '#proteinbar',
  yogurt: 'Yogurt, NFS', 'greek yogurt': '#yogurt', 'peanut butter': '#pb', butter: 'Butter, stick', jam: 'Jam', honey: '#honey', cheese: '#cheese', mayo: 'Mayonnaise, regular', mayonnaise: 'Mayonnaise, regular', ketchup: 'Ketchup', 'olive oil': '#oliveoil', oil: '#oliveoil', sugar: 'Sugar, white, granulated or lump',
  banana: '#banana', apple: 'Apple, raw', orange: 'Orange, raw', mango: 'Mango, raw', grape: 'Grapes, raw', strawberry: 'Strawberries, raw', blueberry: 'Blueberries, raw', watermelon: 'Watermelon, raw', pineapple: 'Pineapple, raw', papaya: 'Papaya, raw', kiwi: 'Kiwi fruit, raw', pear: 'Pear, raw', peach: 'Peach, raw', avocado: '#avocado', 'half avocado': '#avocado',
  chicken: 'Chicken breast, NS as to cooking method, skin not eaten', 'chicken breast': '#chicken', 'grilled chicken': '#chicken', 'chicken thigh': 'Chicken thigh, NS as to cooking method, skin eaten', 'chicken leg': 'Chicken leg, drumstick and thigh, NS as to cooking method, skin eaten', drumstick: 'Chicken leg, drumstick and thigh, NS as to cooking method, skin eaten', 'chicken wing': 'Chicken wing, NS as to cooking method', 'fried chicken': 'Chicken, NS as to part, fried, coated, skin / coating eaten', 'chicken nugget': 'Chicken nuggets, NFS', nugget: 'Chicken nuggets, NFS',
  steak: 'Beef, steak, NFS', beef: 'Beef, NFS', 'ground beef': 'Beef, ground', pork: 'Pork, NFS', 'pork chop': 'Pork, chop, NS as to fat eaten', ham: 'Ham', bacon: 'Bacon, NS as to type of meat, cooked', sausage: 'Sausage, NFS', 'hot dog': 'Hot dog sandwich, NFS, on white bun', duck: 'Duck, cooked, skin eaten', lamb: 'Lamb, NS as to cut', meatball: 'Meatballs, NS as to type of meat, with sauce', char: '#charsiu',
  fish: 'Fish, NFS', salmon: '#salmon', tuna: '#tuna', shrimp: 'Shrimp, NFS', tofu: '#tofu', edamame: '#edamame', sashimi: 'Sushi, topped with salmon', sushi: 'Sushi, NFS', 'fish finger': 'Fish, NFS',
  noodle: 'Noodles, cooked', pasta: 'Pasta, cooked', spaghetti: 'Pasta, cooked', macaroni: 'Pasta, cooked', 'spaghetti bolognese': '#bolognese', bolognese: '#bolognese', 'spaghetti carbonara': 'Pasta with cream sauce and meat, home recipe', carbonara: 'Pasta with cream sauce and meat, home recipe', 'mac cheese': 'Macaroni or noodles with cheese', lasagna: 'Lasagna with meat', ramen: '#ramen', udon: 'Noodle soup, NFS', soba: 'Noodles, cooked', 'instant noodle': '#cupnoodles', 'cup noodle': '#cupnoodles', 'beef noodle': '#twbeefnoodle', 'beef noodle soup': '#twbeefnoodle', 'beef brisket noodle': '#brisket', pho: 'Pho', 'beef pho': 'Pho', 'chicken pho': 'Pho', 'chow mein': 'Lo mein, NFS', 'pad thai': 'Pad Thai, NFS', 'noodle soup': 'Noodle soup, NFS',
  dumpling: 'Wonton, dumpling or pot sticker, steamed', gyoza: 'Wonton, dumpling or pot sticker, fried', potsticker: 'Wonton, dumpling or pot sticker, fried', wonton: 'Wonton, dumpling or pot sticker, steamed', 'spring roll': 'Egg roll, meatless', 'soup dumpling': '#xlb', xlb: '#xlb', 'xiaolongbao': '#xlb', bao: '#charsiubao', congee: 'Congee', 'dim sum': '#siumai', curry: 'Chicken curry', 'chicken curry': 'Chicken curry', 'chicken curry rice': 'Chicken curry with rice', 'beef curry rice': 'Beef curry with rice', 'katsu curry': '#katsucurry',
  burger: '#burger', hamburger: '#burger', cheeseburger: 'Cheeseburger, NFS', bigmac: 'Big Mac (McDonalds)', fries: 'Potato, french fries, NFS', 'french fries': 'Potato, french fries, NFS', pizza: 'Pizza, cheese, from restaurant or fast food, NS as to type of crust', 'pepperoni pizza': 'Pizza with pepperoni, from restaurant or fast food, NS as to type of crust', sandwich: 'Sandwich, NFS', 'club sandwich': 'Club sandwich or sub, restaurant', wrap: '#wrap', burrito: 'Burrito, NFS', taco: 'Taco, NFS', quesadilla: 'Quesadilla, NFS', nacho: 'Nachos, NFS', 'poke bowl': '#poke',
  potato: 'Potato, NFS', 'mashed potato': 'Potato, mashed, NFS', 'baked potato': 'Potato, baked, NFS', 'sweet potato': '#sweetpotato', chip: 'Potato chips, NFS', crisp: 'Potato chips, NFS', salad: 'Lettuce, salad with assorted vegetables including tomatoes and/or carrots, no dressing', 'caesar salad': 'Caesar salad, with romaine, no dressing', 'chicken caesar salad': 'Chicken or turkey caesar garden salad, chicken and/or turkey, lettuce, tomato, cheese, no dressing', broccoli: 'Broccoli, cooked, as ingredient', vegetable: 'Vegetables, stew type, cooked, no added fat', corn: 'Corn, cooked, from restaurant', bean: 'Beans, NFS', 'stir fried vegetable': 'Asian stir fry vegetables, cooked, fat added', 'maple syrup': 'Pancake syrup',  soup: 'Soup, NFS',
  pancake: 'Pancakes, NFS', waffle: 'Waffle, NFS', 'french toast': 'French toast, NFS', bagel: 'Bagel', croissant: 'Croissant', muffin: 'Muffin, NFS', cake: 'Cake or cupcake, NFS', cookie: 'Cookie, NFS', biscuit: 'Cookie, NFS', doughnut: 'Doughnut, NFS', 'ice cream': 'Ice cream, NFS', chocolate: 'Chocolate candy', 'dark chocolate': '#darkchoc', popcorn: 'Popcorn, NFS',
  nut: '#nuts', 'mixed nut': '#nuts', almond: '#almonds', cashew: 'Cashews, NFS', peanut: 'Peanuts, NFS', walnut: 'Walnuts, excluding honey roasted', 'trail mix': 'Trail mix, NFS'
};
const MEANS = new Map(Object.entries(SAID).map(([k, v]) => [wordsOf(k).join(' '), v]));
// Set meals that people name in one breath.
const REWRITE = [[/\bfish (and|&|n) chips\b/g, 'fried fish, french fries'], [/\bchips? and (salsa|dip)\b/g, 'nachos'], [/\bpb ?(&|and|n)? ?j\b/g, 'peanut butter and jelly sandwich'], [/\bbacon (and|&|n) eggs?\b/g, '2 slices bacon, 2 fried eggs'], [/\bmac (and|&|n) cheese\b/g, 'mac cheese'], [/\bbig mac meal\b/g, 'bigmac, french fries, coke'], [/\bbig mac\b/g, 'bigmac'], [/\bcaesar salad\b/g, 'caesar salad, 2 tbsp caesar dressing'], [/\bhotdog/g, 'hot dog'], [/\bsoymilk/g, 'soy milk'], [/\bw\/ ?/g, 'with '], [/\bbeef ?burger/g, 'burger']];

/* ---------- amounts ---------- */
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, dozen: 12, half: 0.5, couple: 2, '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 };
const UNIT = { g: 'g', gr: 'g', gram: 'g', grams: 'g', kg: 'kg', ml: 'ml', l: 'l', litre: 'l', liter: 'l', litres: 'l', liters: 'l', oz: 'oz', ounce: 'oz', ounces: 'oz', cup: 'cup', cups: 'cup', mug: 'cup', bowl: 'bowl', bowls: 'bowl', plate: 'plate', plates: 'plate', slice: 'slice', slices: 'slice', tbsp: 'tbsp', tablespoon: 'tbsp', tablespoons: 'tbsp', tsp: 'tsp', teaspoon: 'tsp', teaspoons: 'tsp', scoop: 'scoop', scoops: 'scoop', glass: 'glass', glasses: 'glass', can: 'can', cans: 'can', bottle: 'bottle', bottles: 'bottle', piece: 'piece', pieces: 'piece', pcs: 'piece', pc: 'piece', handful: 'handful', handfuls: 'handful', serving: 'serving', servings: 'serving', portion: 'serving', portions: 'serving', pack: 'serving', packs: 'serving', packet: 'serving', bag: 'serving', box: 'serving', set: 'serving', order: 'serving', block: 'serving', carton: 'glass', tin: 'can', stick: 'piece', sticks: 'piece' };
const SIZE = { small: 0, medium: 1, regular: 1, large: 2, big: 2 };
const number = t => t in NUM ? NUM[t] : /^\d+([.,]\d+)?$/.test(t) ? parseFloat(t.replace(',', '.')) : /^\d+\/[1-9]\d*$/.test(t) ? t.split('/')[0] / t.split('/')[1] : null;

// One piece of text -> { n, unit, size, words, text }
function amount(text) {
  let t = text.toLowerCase().replace(/(\d)([½¼¾])/g, '$1 $2').replace(/(\d)\s*(kg|grams?|g|ml|l|oz)\b/g, '$1 $2').replace(/\bx\s*(\d+)\b|\b(\d+)\s*x\b/g, ' $1$2 ').split(/[^\p{L}\p{N}%½¼¾⅓⅔./,'-]+/u).filter(Boolean);
  let n = null, unit = '', size = -1, digit = false; const rest = [];
  for (let i = 0; i < t.length; i++) {
    const v = number(t[i]);
    if (v !== null && !(v === 1 && /^an?$/.test(t[i]) && n !== null)) {
      if (!/^an?$/.test(t[i])) digit = true;
      if (n === null || /^an?$/.test(t[i - 1] || '')) n = t[i] === 'dozen' && n ? n * 12 : v;
      else if (v < 1) n += v; else if (t[i] === 'dozen') n *= 12;
      continue;
    }
    if (t[i] in UNIT && !unit && (n !== null || t[i + 1] === 'of')) { unit = UNIT[t[i]]; n ??= 1; continue; }
    if (t[i] in SIZE && size < 0) { size = SIZE[t[i]]; continue; }
    rest.push(t[i]);
  }
  if (unit === 'kg') { unit = 'g'; n *= 1000; } if (unit === 'l') { unit = 'ml'; n *= 1000; } if (unit === 'oz') { unit = 'g'; n *= 28.35; }
  return { n, unit, size, digit, rest, text: rest.join(' ').replace(/^(of|and|with)\s+|\s+(of|and|with)$/g, ''), words: wordsOf(rest.join(' ')) };
}

/* ---------- the food list ---------- */
const tidy = n => { const t = n.replace(/,? ?(NFS|NS as to [^,;]+)/g, '').replace(/,? 100%/, '').replace(/\s+,/g, ',').replace(/ {2,}/g, ' ').replace(/ \/ /g, ' or ').trim(); return t[0].toUpperCase() + t.slice(1); };
const LESS = new Set('reduced nonfat light diet free low lowfat less puerto rican frozen canned dry raw decaffeinated imitation meatless sodium game venison veal toddler lard filling diluted substitute'.split(' '));
let base = null, byName;
// rows: data/usda.json. Without it, only the person's own and the built-in foods are known.
export function prepare(rows) {
  base = rows.map(([name, more, kcal, p, c, f, usual, por]) => ({ key: name, name: tidy(name), t: new Set(wordsOf(name)), more: new Set(wordsOf(more)), first: wordsOf(name)[0], per: { kcal, p, c, f }, usual, por, any: /\bNFS$/.test(name), kind: 0 }));
  byName = new Map(base.map(b => [b.key, b]));
  const df = new Map(); for (const b of base) for (const w of b.t) df.set(w, (df.get(w) || 0) + 1);
  base.df = df; return base.length;
}
export const ready = () => !!base;
const appFood = (f, kind) => ({ id: f.id, name: f.name, t: new Set(wordsOf(`${f.name} ${f.brand || ''}`)), more: new Set(wordsOf(f.tags || '')), first: wordsOf(f.name)[0], food: f, kind });
const BUILT = FOODS.map(f => appFood(f, 1)), builtById = new Map(BUILT.map(b => [b.id, b]));
const listFor = state => { const own = (state.foods || []).map(f => appFood(f, 2)), ids = new Set(own.map(o => o.id)); return { own, all: [...own, ...BUILT.filter(b => !ids.has(b.id)), ...(base || [])] }; };

const VAGUE = new Set('breakfast snack meal drink fat fruit shake'.split(' '));
const near = (a, b) => { // one letter wrong, missing, extra or swapped
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
};
function meant(words, cx) { // typed word -> the known words it could be
  return words.map(w => {
    if (cx.memo.has(w)) return cx.memo.get(w);
    const m = new Map(); if (cx.vocab.has(w)) m.set(w, 1);
    if (w.length > 2) for (const v of cx.vocab) if (v !== w && v.startsWith(w)) m.set(v, m.has(w) ? 0.45 : w.length < 4 ? 0.5 : 0.4 + 0.5 * w.length / v.length);
    if (!m.size && w.length > 3) for (const v of cx.vocab) if (v.length > 3 && near(w, v)) m.set(v, 0.7);
    const df = base?.df.get([...m.keys()][0]) || 1, r = { w, m, weight: m.size ? Math.max(1, Math.log(6000 / df)) : 2.2 };
    cx.memo.set(w, r); return r;
  });
}
function context(state) {
  const { own, all } = listFor(state), vocab = new Set();
  for (const b of all) { for (const w of b.t) vocab.add(w); if (b.kind) for (const w of b.more) vocab.add(w); }
  return { all, own, vocab, memo: new Map(), found: new Map(), ids: new Map(all.filter(b => b.kind).map(b => [b.id, b])) };
}
// Best matches for a few words, best first: [{ b, cover, extra, score }]
function find(words, cx) {
  const k = words.join(' '); if (cx.found.has(k)) return cx.found.get(k);
  const qs = meant(words, cx), total = qs.reduce((s, q) => s + q.weight, 0), out = [];
  if (total) for (const b of cx.all) {
    let got = 0; const used = new Set();
    for (const q of qs) { let best = 0, by = ''; for (const [v, s] of q.m) { const x = b.t.has(v) ? s : b.more.has(v) ? s * (b.kind && !VAGUE.has(v) ? 0.95 : 0.55) : 0; if (x > best) { best = x; by = v; } } got += best * q.weight; if (by) used.add(by); }
    const cover = got / total; if (cover < 0.45) continue;
    let extra = 0, less = 0; for (const w of b.t) if (!used.has(w)) { if (w === 'raw' && b.per.p < 5) { less -= 1.5; continue; } extra++; if (LESS.has(w)) less++; }
    out.push({ b, cover, extra, score: cover - Math.min(0.36, extra * 0.04) - less * 0.05 + (used.has(b.first) ? 0.07 : 0) + (b.any ? 0.06 : 0) + [0, 0.1, 0.22][b.kind] + (cover > 0.95 && !extra ? 0.1 : 0) });
  }
  // The everyday meaning of the words, unless one of the person's own foods is a full match.
  const known = qs.filter(q => q.m.size), share = total ? known.reduce((s, q) => s + q.weight, 0) / total : 0;
  const said = MEANS.has(k) ? k : share < 1 ? known.map(q => q.w).join(' ') : '', to = MEANS.get(said), b = to && (to[0] === '#' ? cx.ids.get(to.slice(1)) || builtById.get(to.slice(1)) : byName?.get(to));
  if (b) { const i = out.findIndex(o => o.b === b); if (i >= 0) out.splice(i, 1); out.push({ b, cover: share || 1, extra: 0, said, score: share < 1 && share ? share + 0.3 : 1.25 }); }
  out.sort((x, y) => y.score - x.score); cx.found.set(k, out); return out;
}

/* ---------- portions ---------- */
const GRAMS = { cup: 240, glass: 250, can: 330, bottle: 500, tbsp: 15, tsp: 5, scoop: 30, handful: 30 };
const LOOKS = { cup: /\bcup\b/, slice: /slice|1 piece/, piece: /piece|slice|nugget|roll|dumpling/, tbsp: /tbsp/, tsp: /tsp/, scoop: /scoop/, can: /\bcan\b/, bottle: /bottle/, handful: /handful/, bowl: /bowl/, plate: /plate/, glass: /glass|cup/, serving: /serving|package|bag|container|pouch|order/ };
const scaleOf = (per, g) => ({ kcal: per.kcal * g / 100, p: per.p * g / 100, c: per.c * g / 100, f: per.f * g / 100 });
// Every way to measure a food: { label, g, u }. The last one is always grams, when known.
function measures(b) {
  if (b.food) {
    const f = b.food, u = { kcal: f.kcal, p: f.p, c: f.c, f: f.f }, m = [{ label: f.serving || '1 serving', g: f.g || 0, u }], k = /^(\d+) ([a-z]+?)s?$/i.exec(f.serving || '');
    if (k && +k[1] > 1 && !/^(g|ml)$/.test(k[2])) m.push({ label: `1 ${k[2]}`, g: (f.g || 0) / k[1], u: { kcal: f.kcal / k[1], p: f.p / k[1], c: f.c / k[1], f: f.f / k[1] }, one: true });
    if (/^½ /.test(f.serving)) m.push({ label: '1 whole', g: f.g * 2, u: { kcal: f.kcal * 2, p: f.p * 2, c: f.c * 2, f: f.f * 2 }, one: true, whole: true });
    if (f.g) m.push({ label: /\bml\b/.test(f.serving) ? 'ml' : 'g', g: 1, u: { kcal: f.kcal / f.g, p: f.p / f.g, c: f.c / f.g, f: f.f / f.g }, gram: true });
    return m;
  }
  const m = b.por.map(([label, g]) => ({ label, g, u: scaleOf(b.per, g) }));
  if (!m.some(x => Math.abs(x.g - b.usual) < 2)) m.unshift({ label: '1 usual serving', g: b.usual, u: scaleOf(b.per, b.usual) });
  return [...m, { label: 'g', g: 1, u: scaleOf(b.per, 1), gram: true }];
}
// Picks the measure and count that fit what was typed.
function choose(b, a) {
  const m = measures(b), n = a.n ?? 1, gram = m.findIndex(x => x.gram), usual = b.food ? 0 : m.findIndex(x => Math.abs(x.g - b.usual) < 2);
  const add = (label, g) => { m.splice(gram, 0, { label, g, u: scaleOf(b.food ? { kcal: b.food.kcal * 100 / b.food.g, p: b.food.p * 100 / b.food.g, c: b.food.c * 100 / b.food.g, f: b.food.f * 100 / b.food.g } : b.per, g) }); return { m, at: gram, q: n }; };
  if (a.unit === 'g' || a.unit === 'ml') return gram >= 0 ? { m, at: gram, q: n } : { m, at: usual, q: 1, unsure: true };
  if (a.unit) {
    const looks = LOOKS[a.unit], fits = m.map((x, i) => i).filter(i => !m[i].gram && looks?.test(m[i].label)), want = [/small|thin/, /medium|regular/, /large|thick/][a.size < 0 ? 1 : a.size], hit = fits.find(i => want.test(m[i].label)) ?? fits[0] ?? -1;
    const one = m.findIndex(x => x.one && looks?.test(x.label)); if (one >= 0) return { m, at: one, q: n };
    if (hit >= 0) return { m, at: hit, q: n };
    if (/^(serving|plate)$/.test(a.unit)) return { m, at: usual, q: n };
    if (a.unit === 'bowl') { const cup = b.por?.find(p => /^1 cup/.test(p[0])); return cup ? add('1 bowl', Math.round(cup[1] * (/soup|noodle|pho|ramen|congee|salad|cereal/i.test(b.key) ? 2 : 1.5))) : { m, at: usual, q: n }; }
    if (GRAMS[a.unit] && gram >= 0 && (!b.food || !/^(glass|cup|can|bottle)$/.test(a.unit) || /\bml\b/.test(b.food.serving))) return { ...add(`1 ${a.unit}`, GRAMS[a.unit]), unsure: a.unit === 'scoop' };
    return { m, at: usual, q: n, unsure: true };
  }
  if (a.size >= 0) { const s = m.findIndex(x => new RegExp(['small', 'medium|regular', 'large'][a.size]).test(x.label)); if (s >= 0) return { m, at: s, q: n }; }
  if (a.n !== null) {
    const one = m.findIndex(x => x.one); if (one >= 0 && (n !== 1 || a.digit || m[one].whole)) return { m, at: one, q: n };
    if (!b.food) { const self = m.findIndex(x => { const w = wordsOf(x.label.replace(/^1 /, '')); return w.length && w.every(v => b.t.has(v)); }); if (self >= 0) return { m, at: self, q: n };
      const each = m.findIndex(x => /^1 (item|piece|whole|medium|regular)/.test(x.label)); if (each >= 0 && (n > 1 || a.digit) && !/small|medium|large|regular/.test(m[usual]?.label)) return { m, at: each, q: n }; }
  }
  return { m, at: usual, q: n };
}

/* ---------- a whole sentence ---------- */
const good = r => r && r.cover >= 0.62;
// Words from more than one part only belong together when they name a food exactly.
const tight = r => r && r.cover >= 0.93 && (r.said || !r.extra);
function pieces(text) { // hard breaks first, then a number that starts a new food
  let t = ` ${text.toLowerCase().normalize('NFKC')} `; for (const [a, b] of REWRITE) t = t.replace(a, b);
  const out = [];
  for (const part of t.replace(/(\d),(\d)/g, '$1.$2').split(/[,;\n，、。]|\+|\bplus\b|\bthen\b|\balso\b/)) {
    const w = part.trim().split(/\s+/).filter(Boolean); let cur = [];
    w.forEach((x, i) => {
      const joined = /^(\d+([./]\d+)?)(kg|g|ml|l|oz)$/.test(x), num = joined || number(x) !== null && x !== 'dozen';
      const foodBefore = cur.some(y => number(y) === null && !UNIT[y] && !SIZE[y] && !FILLER.has(y)), last = joined ? i === w.length - 1 : i >= w.length - 2 && (i === w.length - 1 || UNIT[w[i + 1]]);
      if (num && foodBefore && !last && !/^(and|with|&|of)$/.test(cur.at(-1))) { out.push(cur.join(' ')); cur = []; }
      cur.push(x);
    });
    if (cur.length) out.push(cur.join(' '));
  }
  return out;
}
function split(part, cx) { // "eggs and toast" is two foods, "ham and cheese sandwich" is one
  const bits = part.replace(/^\s*(and|with|&)\s+|\s+(and|with|&)\s*$/g, '').split(/\s+(?=(?:and|with|&|n)\s)/), out = [], join = (i, j) => bits.slice(i, j).join(' ').replace(/^(and|with|&|n)\s+/, '');
  for (let i = 0; i < bits.length;) {
    let j = bits.length - 1;
    for (; j > i; j--) { const a = amount(join(i, j + 1)); if (bits.slice(i + 1, j + 1).some(b => amount(b).n !== null) || !tight(find(a.words, cx)[0])) continue; break; }
    out.push(join(i, j + 1)); i = j + 1;
  }
  return out;
}
function unglue(a, cx) { // "eggs toast latte", with nothing in between
  const W = a.words, r = find(W, cx)[0]; if (W.length < 2 || W.length > 8 || tight(r) || r?.cover > 0.9) return [a];
  const best = Array(W.length + 1).fill(null); best[0] = [];
  for (let e = 1; e <= W.length; e++) for (let s = 0; s < e; s++) { if (!best[s] || (s === 0 && e === W.length)) continue; const f = find(W.slice(s, e), cx)[0]; if (!(e - s > 1 ? tight(f) : f?.cover > 0.93)) continue; if (!best[e] || best[s].length + 1 < best[e].length) best[e] = [...best[s], W.slice(s, e)]; }
  return best[W.length] ? best[W.length].map((w, i) => ({ ...(i ? { n: null, unit: '', size: -1 } : a), words: w, rest: w, text: w.join(' ') })) : [a];
}
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
function toItem(r, a) {
  const { m, at, q, unsure } = choose(r.b, a), words = [...r.b.t, ...r.b.more], said = r.said && r.said.split(' ');
  const missed = [...new Set(a.rest || [])].filter(w => { const [s] = wordsOf(w); return s && !(said ? said.includes(s) : words.some(v => v === s || v.startsWith(s) || near(v, s))); });
  return { name: r.said && !r.b.food && r.said !== 'bigmac' ? cap(missed.length ? r.said : a.text) : r.b.name, ref: r.b.id || '', from: r.b.kind ? '' : r.b.name, m, at, q, asked: a, typed: a.text, unsure: !!unsure, missed };
}
// text -> { items, unknown: [words that match nothing] }
export function describe(text, state) {
  const cx = context(state), items = [], unknown = [];
  for (const part of pieces(text.slice(0, 300))) for (const bit of split(part, cx)) for (const a of unglue(amount(bit), cx)) {
    if (!a.words.length) continue;
    const r = find(a.words, cx)[0]; if (good(r)) items.push(toItem(r, a)); else unknown.push(a.text);
  }
  return { items: items.slice(0, 15), unknown };
}
// Other foods one typed food could be, for the list under the search box and for "Change".
export function matches(text, state, max = 25, asked) {
  const cx = context(state); let a = amount(text); if (a.n === null && asked) a = { ...a, n: asked.n, unit: asked.unit, size: asked.size, digit: asked.digit };
  if (!a.words.length) return [];
  const seen = new Set(), out = [];
  for (const r of find(a.words, cx)) { if (r.cover < 0.5 || out.length >= max) break; const k = r.b.name.toLowerCase(); if (!seen.has(k)) { seen.add(k); out.push(toItem({ ...r, said: false }, a)); } }
  return out;
}
export const nutrition = i => { const u = i.m[i.at].u; return { kcal: u.kcal * i.q, p: u.p * i.q, c: u.c * i.q, f: u.f * i.q }; };
// The chosen measure as a food to log: weights become one serving of that weight.
export function asFood(i) {
  const x = i.m[i.at];
  return x.gram ? { name: i.name, serving: `${Math.round(i.q)} ${x.label}`, g: i.q, q: 1, u: nutrition(i), ref: '' }
    : { name: i.name, serving: x.g && !/\d (g|ml)\b/.test(x.label) ? `${x.label}, ${Math.round(x.g)} g` : x.label, g: x.g, q: i.q, u: x.u, ref: i.at === 0 ? i.ref : '' };
}
