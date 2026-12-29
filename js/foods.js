// Built-in foods. Numbers are typical values for ONE serving, not lab data:
// packaged basics follow common labels, restaurant dishes are estimates and
// marked est. Fields: id, name, serving, grams (0 = not weighed), kcal,
// protein, carbs, fat, place (home|out|any), fill (1 goes down easily .. 3
// very filling), rich (nutrient-dense), tags.
const F = (id, name, serving, g, kcal, p, c, f, place, fill, rich, tags = '') =>
  ({ id, name, serving, g, kcal, p, c, f, place, fill, rich: !!rich, tags, est: place === 'out' });

export const FOODS = [
  // Breakfast and home basics
  F('oats', 'Quaker quick oats', '40 g dry', 40, 150, 5, 27, 3, 'home', 2, 1, 'breakfast oatmeal porridge'),
  F('egg', 'Boiled egg', '1 large', 50, 78, 6.3, 0.6, 5.3, 'any', 1, 1, 'breakfast snack'),
  F('milk', 'Whole milk', '250 ml', 250, 155, 8, 12, 8.3, 'any', 1, 1, 'drink'),
  F('soymilk', 'Soy milk, sweetened', '250 ml', 250, 125, 6.3, 16, 4, 'any', 1, 1, 'drink vitasoy'),
  F('chocmilk', 'Chocolate milk', '250 ml', 250, 200, 8, 27, 7, 'any', 1, 0, 'drink snack'),
  F('banana', 'Banana', '1 medium', 118, 105, 1.3, 27, 0.4, 'any', 1, 1, 'fruit snack'),
  F('pb', 'Peanut butter', '1 tbsp', 16, 95, 3.5, 3.5, 8, 'home', 1, 1, 'snack'),
  F('yogurt', 'Greek yogurt, full fat', '150 g', 150, 145, 13.5, 6, 7.5, 'any', 1, 1, 'breakfast snack yoghurt'),
  F('honey', 'Honey', '1 tbsp', 21, 64, 0, 17, 0, 'home', 1, 0, ''),
  F('almonds', 'Almonds', '30 g handful', 30, 174, 6.4, 6.5, 15, 'any', 1, 1, 'nuts snack'),
  F('nuts', 'Mixed nuts', '30 g handful', 30, 180, 5, 6.5, 16, 'any', 1, 1, 'snack'),
  F('raisins', 'Raisins', '30 g', 30, 90, 1, 24, 0.1, 'any', 1, 1, 'dried fruit snack'),
  F('darkchoc', 'Dark chocolate', '25 g', 25, 150, 2, 11.5, 10.7, 'any', 1, 1, 'snack'),
  F('avocado', 'Avocado', '½ medium', 75, 120, 1.5, 6.4, 11, 'home', 1, 1, 'fruit'),
  F('toast', 'Wholemeal toast', '2 slices', 70, 175, 8, 30, 2.4, 'home', 2, 1, 'breakfast bread'),
  F('cheese', 'Cheese slice', '1 slice', 20, 60, 3.6, 1, 4.6, 'home', 1, 0, ''),
  F('oliveoil', 'Olive oil', '1 tbsp', 14, 119, 0, 0, 13.5, 'home', 1, 1, 'fat'),
  F('whey', 'Whey protein', '1 scoop, 30 g', 30, 120, 24, 3, 1.5, 'home', 1, 1, 'powder shake drink'),
  F('oj', 'Orange juice', '250 ml', 250, 112, 1.7, 26, 0.5, 'any', 1, 0, 'drink'),
  // Home cooking
  F('rice', 'Steamed white rice', '1 bowl, 200 g', 200, 260, 4.8, 56, 0.6, 'any', 2, 0, ''),
  F('chicken', 'Chicken breast, cooked', '120 g', 120, 198, 37, 0, 4.3, 'home', 3, 1, 'meat'),
  F('salmon', 'Salmon fillet, cooked', '120 g', 120, 247, 26.5, 0, 15, 'home', 2, 1, 'fish'),
  F('tofu', 'Firm tofu', '150 g', 150, 129, 13, 3.5, 7, 'home', 2, 1, ''),
  F('tuna', 'Canned tuna, drained', '100 g', 100, 110, 25, 0, 1, 'home', 2, 1, 'fish'),
  F('sweetpotato', 'Sweet potato', '150 g', 150, 135, 3, 31, 0.2, 'any', 2, 1, ''),
  F('edamame', 'Edamame, shelled', '100 g', 100, 125, 12, 9, 5, 'any', 2, 1, 'snack'),
  // Hong Kong meals out
  F('charsiu', 'Char siu rice', '1 plate', 0, 700, 32, 88, 24, 'out', 3, 0, 'bbq pork roast meal'),
  F('soychicken', 'Soy sauce chicken rice', '1 plate', 0, 680, 36, 84, 22, 'out', 3, 0, 'roast meal'),
  F('roastgoose', 'Roast goose rice', '1 plate', 0, 800, 34, 84, 36, 'out', 3, 0, 'duck roast meal'),
  F('siuyuk', 'Roast pork belly rice', '1 plate', 0, 845, 32, 84, 42, 'out', 3, 0, 'siu yuk roast meal'),
  F('hainan', 'Hainanese chicken rice', '1 plate', 0, 750, 35, 88, 28, 'out', 3, 0, 'meal'),
  F('wonton', 'Wonton noodle soup', '1 bowl', 0, 400, 20, 55, 11, 'out', 2, 0, 'meal'),
  F('brisket', 'Beef brisket noodles', '1 bowl', 0, 600, 32, 66, 23, 'out', 3, 0, 'meal'),
  F('fishball', 'Fishball noodles', '1 bowl', 0, 400, 20, 62, 8, 'out', 2, 0, 'meal'),
  F('satay', 'Satay beef instant noodles', '1 bowl', 0, 600, 24, 64, 28, 'out', 2, 0, 'breakfast cha chaan teng meal'),
  F('macaroni', 'Ham and egg macaroni soup', '1 bowl', 0, 400, 19, 54, 12, 'out', 2, 0, 'breakfast cha chaan teng'),
  F('beefhofun', 'Dry-fried beef ho fun', '1 plate', 0, 1050, 38, 118, 47, 'out', 3, 0, 'noodles meal'),
  F('yeungchow', 'Yeung Chow fried rice', '1 plate', 0, 950, 30, 125, 37, 'out', 3, 0, 'meal'),
  F('bakedpork', 'Baked pork chop rice', '1 plate', 0, 1145, 48, 130, 48, 'out', 3, 0, 'cha chaan teng meal'),
  F('eggtoast', 'Scrambled eggs and toast', '1 set', 0, 485, 20, 38, 28, 'out', 2, 1, 'breakfast cha chaan teng'),
  F('pineapplebun', 'Pineapple bun with butter', '1', 0, 430, 8, 50, 22, 'out', 2, 0, 'bolo bao snack'),
  F('frenchtoast', 'Hong Kong French toast', '1 plate', 0, 600, 14, 62, 33, 'out', 2, 0, 'snack'),
  F('eggtart', 'Egg tart', '1', 0, 220, 4, 24, 12, 'out', 1, 0, 'snack'),
  F('milktea', 'Hot milk tea', '1 cup', 0, 140, 3.5, 17, 6.5, 'out', 1, 0, 'drink'),
  F('icedmilktea', 'Iced milk tea', '1 glass', 0, 200, 4, 29, 7.5, 'out', 1, 0, 'drink'),
  F('cheungfun', 'Rice rolls with sauce', '1 serving', 0, 305, 6, 52, 8, 'out', 2, 0, 'cheung fun breakfast'),
  F('siumai', 'Siu mai', '4 pieces', 0, 240, 13, 13, 15, 'out', 2, 0, 'dim sum snack'),
  F('hargow', 'Har gow', '4 pieces', 0, 190, 9, 23, 7, 'out', 2, 0, 'dim sum shrimp snack'),
  F('congee', 'Pork and century egg congee', '1 bowl', 0, 325, 19, 46, 7, 'out', 2, 0, 'breakfast'),
  F('charsiubao', 'Steamed char siu bun', '1', 0, 210, 7, 34, 5, 'out', 1, 0, 'snack bao'),
  // Taiwan meals out
  F('twbeefnoodle', 'Taiwanese beef noodle soup', '1 large bowl', 0, 650, 38, 75, 22, 'out', 3, 0, 'niu rou mian meal'),
  F('luroufan', 'Braised pork rice', '1 bowl', 0, 530, 17, 66, 22, 'out', 2, 0, 'lu rou fan minced pork meal'),
  F('xlb', 'Xiao long bao', '8 pieces', 0, 477, 22, 50, 21, 'out', 2, 0, 'soup dumplings meal'),
  F('jipai', 'Fried chicken cutlet', '1 large', 0, 600, 38, 38, 33, 'out', 3, 0, 'ji pai snack meal'),
  F('bento', 'Pork chop bento', '1 box', 0, 850, 38, 100, 33, 'out', 3, 0, 'bian dang lunch box meal'),
  F('chickenbento', 'Chicken leg bento', '1 box', 0, 800, 42, 95, 28, 'out', 3, 0, 'bian dang lunch box meal'),
  F('guabao', 'Gua bao', '1', 0, 400, 15, 42, 19, 'out', 2, 0, 'pork belly bun snack'),
  F('danbing', 'Egg crepe roll', '1', 0, 300, 12, 30, 15, 'out', 1, 0, 'dan bing breakfast'),
  F('scallionegg', 'Scallion pancake with egg', '1', 0, 404, 13, 43, 20, 'out', 2, 0, 'cong you bing breakfast snack'),
  // Other meals out
  F('gyudon', 'Beef rice bowl', '1 regular', 0, 745, 27, 98, 27, 'out', 3, 0, 'gyudon japanese meal'),
  F('ramen', 'Tonkotsu ramen', '1 bowl', 0, 850, 34, 90, 39, 'out', 3, 0, 'japanese meal'),
  F('katsucurry', 'Pork katsu curry', '1 plate', 0, 995, 38, 125, 38, 'out', 3, 0, 'japanese meal'),
  F('sushi', 'Salmon sushi set', '10 pieces', 0, 500, 24, 78, 10, 'out', 2, 1, 'japanese meal'),
  F('poke', 'Salmon poke bowl', '1 bowl', 0, 650, 32, 78, 23, 'out', 2, 1, 'meal'),
  F('wrap', 'Chicken wrap', '1', 0, 450, 27, 42, 19, 'out', 2, 0, 'meal'),
  F('burger', 'Beef burger', '1', 0, 540, 26, 42, 30, 'out', 2, 0, 'meal'),
  F('bolognese', 'Spaghetti bolognese', '1 plate', 0, 650, 30, 80, 23, 'out', 3, 0, 'pasta meal'),
  // Convenience store
  F('onigiri', 'Salmon onigiri', '1', 0, 180, 4.5, 37, 1.5, 'out', 1, 0, 'rice ball snack'),
  F('tunaonigiri', 'Tuna mayo onigiri', '1', 0, 220, 5.5, 37, 5.5, 'out', 1, 0, 'rice ball snack'),
  F('eggsandwich', 'Egg sandwich', '1 pack', 0, 330, 13, 29, 18, 'out', 2, 1, 'breakfast snack'),
  F('hamsandwich', 'Ham and cheese sandwich', '1 pack', 0, 320, 15, 31, 15, 'out', 2, 0, 'breakfast snack'),
  F('teaegg', 'Tea egg', '1', 0, 75, 6.3, 1, 5, 'out', 1, 1, 'snack'),
  F('proteinbar', 'Protein bar', '1 bar', 0, 215, 20, 21, 7, 'out', 1, 0, 'snack'),
  F('yogurtdrink', 'Yogurt drink', '200 ml', 0, 160, 5, 28, 3, 'out', 1, 0, 'drink snack'),
  F('cupnoodles', 'Cup noodles', '1 cup', 0, 380, 9, 52, 15, 'out', 2, 0, 'snack')
];

// Ready-made combinations. Totals are always added up from the items, so they
// cannot drift from the foods above. when: breakfast | snack | meal.
const C = (id, name, items, when, place, fill, rich, drink) =>
  ({ id, name, items, when, place, fill, rich: !!rich, drink: !!drink, combo: true });

export const COMBOS = [
  C('c-oatshake', 'Oat, banana and peanut butter shake', [['oats', 1], ['milk', 1], ['banana', 1], ['pb', 1]], ['breakfast', 'snack'], 'home', 1, 1, 1),
  C('c-gainermilk', 'Mass gainer with whole milk', [['gainer', 1], ['milk', 1]], ['breakfast', 'snack'], 'home', 1, 1, 1),
  C('c-gaineregg', 'Mass gainer and 2 boiled eggs', [['gainer', 1], ['egg', 2]], ['breakfast'], 'home', 2, 1, 1),
  C('c-gaineroat', 'Mass gainer blended with oats', [['gainer', 1], ['oats', 1]], ['breakfast', 'snack'], 'home', 2, 1, 1),
  C('c-oategg', 'Oats with milk, banana and 2 eggs', [['oats', 1], ['milk', 1], ['banana', 1], ['egg', 2]], ['breakfast'], 'home', 3, 1),
  C('c-overnight', 'Overnight oats, yogurt and honey', [['oats', 1], ['yogurt', 1], ['milk', 0.5], ['honey', 1], ['almonds', 0.5]], ['breakfast', 'snack'], 'home', 2, 1),
  C('c-pboats', 'Peanut butter oats with milk', [['oats', 1], ['milk', 1], ['pb', 2]], ['breakfast'], 'home', 2, 1),
  C('c-avoegg', 'Avocado toast and 2 eggs', [['toast', 1], ['avocado', 1], ['egg', 2]], ['breakfast'], 'home', 3, 1),
  C('c-yogurtnut', 'Yogurt, honey and almonds', [['yogurt', 1], ['honey', 1], ['almonds', 1]], ['snack', 'breakfast'], 'any', 1, 1),
  C('c-pbbanana', 'Banana with peanut butter', [['banana', 1], ['pb', 2]], ['snack'], 'home', 1, 1),
  C('c-nutmilk', 'Mixed nuts and chocolate milk', [['nuts', 1], ['chocmilk', 1]], ['snack'], 'any', 1, 1),
  C('c-eggmilk', '2 boiled eggs and whole milk', [['egg', 2], ['milk', 1]], ['snack', 'breakfast'], 'any', 1, 1),
  C('c-choctrail', 'Nuts, raisins and dark chocolate', [['nuts', 1], ['raisins', 1], ['darkchoc', 1]], ['snack'], 'any', 1, 1),
  C('c-wheymilk', 'Whey with milk and banana', [['whey', 1], ['milk', 1], ['banana', 1]], ['snack', 'breakfast'], 'home', 1, 1, 1),
  C('c-storebfast', 'Egg sandwich and soy milk', [['eggsandwich', 1], ['soymilk', 1]], ['breakfast', 'snack'], 'out', 2, 1),
  C('c-storesnack', 'Tuna onigiri and 2 tea eggs', [['tunaonigiri', 1], ['teaegg', 2]], ['snack', 'breakfast'], 'out', 2, 1),
  C('c-barmilk', 'Protein bar and whole milk', [['proteinbar', 1], ['milk', 1]], ['snack'], 'out', 1, 0),
  C('c-charsiuegg', 'Char siu rice and a tea egg', [['charsiu', 1], ['teaegg', 1]], ['meal'], 'out', 3, 0),
  C('c-wontonmilk', 'Wonton noodles and soy milk', [['wonton', 1], ['soymilk', 1]], ['meal'], 'out', 2, 0),
  C('c-salmonrice', 'Salmon, rice and avocado', [['salmon', 1], ['rice', 1], ['avocado', 1]], ['meal'], 'home', 3, 1),
  C('c-chickenrice', 'Chicken, rice and olive oil', [['chicken', 1], ['rice', 1.5], ['oliveoil', 1]], ['meal'], 'home', 3, 1)
];
