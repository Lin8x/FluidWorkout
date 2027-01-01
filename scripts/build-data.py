#!/usr/bin/env python3
"""Build the bundled food and exercise libraries.
usage: build-data.py <tempolife-foods.json> <exercises.json> <body.json> <out dir>
"""
import json,re,sys,os
foods,exs,body,out=sys.argv[1:5]; here=os.path.dirname(os.path.abspath(__file__))
raw=[x for x in json.load(open(foods)) if x['kcal_per_100g'] is not None]
CAT={'Liha':'meat','Köög':'veg','Leiva':'bread','Valmis':'meal','Magus':'sweet','Puuv':'fruit','Joog':'drink','Kaun':'legume','Kala':'fish','Piim':'dairy','Rasv':'fat','Homm':'cereal','Tera':'grain','Supid':'soup','Snäk':'snack','Pähk':'nut','Kart':'potato','Kast':'sauce','Vürt':'spice','Munad':'egg','Salat':'salad','Eesti':'meal'}
cat=lambda c: next((v for k,v in CAT.items() if (c or '').startswith(k)),'meal')
r=lambda v: None if v is None else round(v,1)
row=lambda x:[x['name'],cat(x['category']),round(x['kcal_per_100g']),r(x['protein_g']) or 0,r(x['carbs_g']) or 0,r(x['fat_g']) or 0,r(x['fiber_g']),r(x['sugar_g']),r(x['saturated_fat_g']),None if x['salt_g'] is None else round(x['salt_g']*400)]
seen=set(); rows=[]
for x in raw:
    t=row(x); k=(t[0].lower(),t[2])
    if k in seen: continue
    seen.add(k); rows.append(t)
usda={}
for x in raw:
    if x['source']=='usda_sr_legacy': usda.setdefault(x['name'].lower(),x)
common=[];miss=[]
for line in open(here+'/common-foods.txt'):
    line=line.strip()
    if not line: continue
    alias,q,sv=line.split('|'); toks=[t.strip() for t in re.split('[,;]',q) if t.strip()]
    c=[n for n in usda if all(t in n for t in toks)]
    # prefer exact, then names that start the same way, then the shortest
    c.sort(key=lambda n:(n!=q, not n.startswith(toks[0]), len(n)))
    if not c: miss.append(alias+' <- '+q); continue
    x=usda[c[0]]; common.append([alias]+row(x)[1:]+[[[a,float(b)] for a,b in (s.split('=') for s in sv.split(','))],x['name']])
if '-v' in sys.argv:
    for c in common: print(f"{c[0]:28} {c[2]:4} P{c[3]} C{c[4]} F{c[5]}  <- {c[-1]}")
print(len(rows),'foods',len(common),'common; missing:',miss)
json.dump({'common':common,'all':rows},open(out+'/foods.json','w'),ensure_ascii=False,separators=(',',':'))
ex=[[x['id'],x['name'],x['equipment'],x['category'],x['level'][0],(x['mechanic'] or ' ')[0],x['primaryMuscles'],x['secondaryMuscles'],x['instructions']] for x in json.load(open(exs))]
json.dump(ex,open(out+'/exercises.json','w'),ensure_ascii=False,separators=(',',':'))
json.dump(json.load(open(body)),open(here+'/../src/data/body.json','w'),separators=(',',':'))
