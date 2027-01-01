#!/usr/bin/env python3
"""Add the large food lists. Needs pyarrow.
usage: build-foods.py <usda-calories.csv> <usda-branded.parquet...> <restaurants.csv>   (run after build-data.py)
Writes public/foods.json (generic and restaurant foods), public/brands.bin (gzip, one product per line) and src/data/food-labels.json."""
import sys,os,csv,json,re,gzip,collections
import pyarrow.parquet as pq
here=os.path.dirname(os.path.abspath(__file__)); root=here+'/..'; cal,*brands,rest=sys.argv[1:]
f=lambda v: None if v in (None,'') else float(v)
r1=lambda v: None if v is None else round(v,1)
def sane(k,p,c,fa):
    if None in (k,p,c,fa) or min(k,p,c,fa)<0 or k>905 or p+c+fa>104: return False
    est=4*p+4*c+9*fa; return abs(est-k)<=max(40,0.35*max(est,k)) or (k<est and c>0)
d=json.load(open(root+'/public/foods.json')); common=d['common']; base=d['all'][:d.get('base',len(d['all']))]
have={x[0].lower() for x in base}; survey=[]
DROP=re.compile(r'\b(baby food|infant formula|baby|toddler)\b',re.I)
CATS=[('soup',r'^soup|ramen|pho\b|chowder|broth'),('drink',r'^(coffee|tea|milk|soft drink|beer|wine|water|energy drink|sports drink|cocktail|fruit smoothie|liqueur)|juice|drink|shake|latte|lemonade'),('egg',r'^egg'),('fish',r'^(fish|shrimp|crab|lobster|clams|oyster|scallop|squid|tuna|salmon)'),('meat',r'^(beef|pork|chicken|turkey|lamb|veal|ham|bacon|sausage|duck|goat|venison|liver|frankfurter)'),('salad',r'salad'),('bread',r'^(bread|roll|bagel|biscuit|tortilla|muffin|croissant|crackers)'),('cereal',r'^(cereal|granola|oatmeal)'),('potato',r'^(potato|sweet potato)'),('sweet',r'^(cake|cookie|pie|ice cream|candy|doughnut|pudding|brownie|cheesecake|pastry|danish|frozen|gelatin)|chocolate'),('snack',r'chips|popcorn|pretzel|snack|bar\b'),('nut',r'nuts|almond|cashew|peanut|seeds'),('sauce',r'sauce|dressing|dip|gravy|syrup|ketchup|mustard|salsa'),('fruit',r'^(apple|banana|orange|berr|grape|melon|pear|peach|fruit|mango|strawberr|blueberr)'),('dairy',r'^(cheese|yogurt|cream)'),('legume',r'^(beans|black|pinto|lentil|chickpea|refried|soybean)'),('grain',r'^(rice|pasta|noodle|quinoa|macaroni|couscous)'),('fat',r'^(butter|oil|margarine|lard)')]
cat=lambda n: next((c for c,p in CATS if re.search(p,n.lower())),'meal')
for x in csv.DictReader(open(cal)):
    if x['data_type'] not in ('survey_fndds_food','sr_legacy_food','foundation_food') or DROP.search(x['description']): continue
    k,p,c,fa=map(f,(x['energy_kcal'],x['protein_g'],x['carb_g'],x['fat_g'])); n=re.sub(r', NFS$','',x['description'])
    if None in (k,p,c,fa) or k>905 or n.lower() in have: continue
    have.add(n.lower()); survey.append([n,cat(n),round(k),r1(p),r1(c),r1(fa),None,None,None,None])
out=base+survey
menu=[]
for x in csv.DictReader(open(rest)):
    if x['verified']!='yes' or not x['item'].strip(): continue
    v=[f(x[k]) for k in ('calories','protein_g','carbs_g','fat_g','fiber_g','sodium_mg')]
    if v[0] is None or v[0]>4000: continue
    menu.append([x['item'],x['chain'],round(v[0]),v[1] or 0,v[2] or 0,v[3] or 0,v[4],None if v[5] is None else round(v[5])])
json.dump({'common':common,'base':len(base),'all':out,'menu':menu},open(root+'/public/foods.json','w'),ensure_ascii=False,separators=(',',':'))
# ---- packaged products
C={'id':'FOOD_ID','n':'FOOD_NAME','s':'FOOD_SERVING_SIZE','k':'ENERGY (KCAL)','p':'PROTEIN (G)','c':'CARBOHYDRATE, BY DIFFERENCE (G)','f':'TOTAL LIPID (FAT) (G)','b':'FIBER, TOTAL DIETARY (G)','u':'TOTAL SUGARS (G)','a':'FATTY ACIDS, TOTAL SATURATED (G)','o':'SODIUM, NA (MG)'}
def tidy(n):
    n=re.sub(r'\s+',' ',n.replace('|','/')).strip(' ,').lower(); seg=[s.strip() for s in n.split(',') if s.strip()]; keep=[]
    for s in seg:
        before=set(re.findall(r'\w+',' '.join(keep)))
        if keep and set(re.findall(r'\w+',s))<=before: continue
        keep.append(s)
    return ', '.join(keep)[:90]
g=lambda v: '' if v is None else ('%.1f'%v).rstrip('0').rstrip('.') or '0'
rows=collections.OrderedDict(); bad=0
for path in brands:
    t=pq.ParquetFile(path); names=set(t.schema_arrow.names); miss=[v for v in C.values() if v not in names]; assert not miss,miss
    for b in t.iter_batches(50000,columns=list(C.values())):
        for x in b.to_pylist():
            q=[x[C[k]] for k in 'kpcf']
            q=[q[0]]+[0 if z is None else z for z in q[1:]]
            n=tidy(x['FOOD_NAME'] or '')
            if not sane(*q) or len(n)<3: bad+=1; continue
            m=re.match(r'([\d.]+) (G|GRM|ML|MLT|MG|MC|IU)\b',x[C['s']] or ''); sv=g(round(float(m[1]),1)) if m and m[2] in('G','GRM','ML','MLT') and 0<float(m[1])<2000 else ''
            o=x[C['o']]; key='|'.join([n,str(round(q[0])),*[g(z) for z in q[1:]],*[g(x[C[k]]) for k in 'bua'],'' if o is None or o>40000 else str(round(o)),sv])
            code=re.sub(r'\D','',x['FOOD_ID'] or '').lstrip('0'); rows.setdefault(key,set())
            if 7<=len(code)<=14: rows[key].add(code)
if brands:
  lines=sorted(k+'|'+' '.join(sorted(v)) for k,v in rows.items())
  raw='\n'.join(lines).encode('ascii','ignore'); open(root+'/public/brands.bin','wb').write(gzip.compress(raw,9,mtime=0))
  print(len(out),'generic',len(menu),'menu',len(lines),'products',sum(map(len,rows.values())),'barcodes; dropped',bad,'raw MB',len(raw)/1e6,'gz MB',os.path.getsize(root+'/public/brands.bin')/1e6)
# ---- what the on-device photo AI can name
idx=[(x[0].lower(),i) for i,x in enumerate(out)]; sv_start=len(base); lab=[]; lo=None
for line in open(here+'/food-labels.txt'):
    line=line.strip()
    if line.startswith('#'): lo=[int(z) for z in line[1:].split()]; continue
    if not line: continue
    for part in re.split(r';(?=[^;=]+=)',line):
        name,q=part.split('='); q=re.sub(r', nfs$','',q.strip()); toks=[z.strip() for z in re.split('[,;]',q) if z.strip()]
        hit=[(n!=q, not n.startswith(toks[0]), i<sv_start, len(n), i) for n,i in idx if all(z in n for z in toks)]
        if not hit: print('NO MATCH',name,'<-',q); continue
        i=min(hit)[4]; lab.append([name.strip(),i,*lo])
        if '-v' in os.environ.get('V',''): print(f'{name:32}{out[i][2]:5}  {out[i][0]}')
json.dump(lab,open(root+'/src/data/food-labels.json','w'),separators=(',',':')); print(len(lab),'labels')
