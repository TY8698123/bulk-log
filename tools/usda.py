"""Turns the USDA survey food file (FNDDS, public domain) into data/usda.json.
Usage: python3 tools/usda.py surveyDownload.json
Download: https://fdc.nal.usda.gov/download-datasets.html, Survey Foods (FNDDS), JSON.
Row: [name, other words, kcal, protein, carbs, fat (all per 100 g), usual grams, [[portion, grams], ...]]
"""
import json, re, sys
foods = json.load(open(sys.argv[1]))['SurveyFoods']
WANT = {'Energy': 0, 'Protein': 1, 'Carbohydrate, by difference': 2, 'Total lipid (fat)': 3}
SKIP = re.compile(r'\b(baby|infant|toddler|human milk|tube feeding|water, (tap|bottled))\b', re.I)
def num(v): return int(v) if v == int(v) else round(v, 1)
rows = []
for f in foods:
    name = f['description']
    cat = f['wweiaFoodCategory']['wweiaFoodCategoryDescription']
    if SKIP.search(name) or cat.startswith(('Formula', 'Baby', 'Human')): continue
    n = [0] * 4
    for x in f['foodNutrients']:
        k = x['nutrient']['name']
        if k in WANT: n[WANT[k]] = num(round(x['amount'], 1))
    usual, por = 0, []
    for p in sorted(f['foodPortions'], key=lambda p: p['sequenceNumber']):
        t, g = p['portionDescription'], p['gramWeight']
        if not g or g < 0.5: continue
        if t == 'Quantity not specified': usual = num(g); continue
        if re.search(r'guideline|cubic inch|linear inch|surface inch|yields|100 calorie|with ice|\(no ice\)|not eaten|McDonald|Wendy|Burger King|KFC|Taco Bell|Subway', t, re.I): continue
        t = re.sub(r' \(yield after[^)]*\)', '', t)
        t = re.sub(r', NFS| \(NFS\)|, any size', '', t).replace('tablespoon', 'tbsp').replace('teaspoon', 'tsp').replace('hamburger/cheeseburger', 'burger')
        t = t.replace('medium or regular', 'medium').replace('small or thin/very thin', 'thin').replace('large or thick', 'thick').replace('small or thin', 'thin').replace('small/regular', 'medium')
        if all(t != a for a, _ in por): por.append([t, num(g)])
    if not usual: usual = por[0][1] if por else 100
    extra = ' '.join(a['value'] for a in f['foodAttributes'] if a.get('foodAttributeType', {}).get('name') == 'Additional Description')
    seen = set(re.findall(r"[a-z]+", name.lower())); words = []
    for w in re.findall(r"[a-z]{3,}", extra.lower()):
        if w not in seen and w not in ('the', 'and', 'with', 'for', 'from', 'not', 'include', 'includes', 'other', 'any', 'all', 'added', 'type'): seen.add(w); words.append(w)
    rows.append([name, ' '.join(words[:30]), *n, usual, por[:7]])
json.dump(rows, open('data/usda.json', 'w'), separators=(',', ':'), ensure_ascii=False)
print(len(rows))
