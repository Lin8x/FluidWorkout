#!/usr/bin/env python3
"""Second step for packaged products: adds brand names, and products the USDA list lacks, from Open Food Facts (ODbL).
usage: build-brands.py <off.jsonl> <usda lines file>
off.jsonl holds one [code, brands, name, sold in US, scans, serving g, [kcal,p,c,f,fiber,sugar,sat,sodium g] per 100 g] per line,
read from https://huggingface.co/datasets/openfoodfacts/product-database (food.parquet).
Writes public/brands.bin: name|kcal|p|c|f|fiber|sugar|sat|sodium mg|serving g|how often scanned 0-9|barcodes."""
import sys,os,re,json,gzip,math,unicodedata
here=os.path.dirname(os.path.abspath(__file__)); out=here+'/../public/brands.bin'
g=lambda v: '' if v is None else ('%.1f'%v).rstrip('0').rstrip('.') or '0'
fold=lambda s: unicodedata.normalize('NFKD',s.replace('’',"'").replace('®','').replace('™','')).encode('ascii','ignore').decode().replace('|','/').lower()
def num(v):
    try: v=float(v); return v if v==v and v>=0 else None
    except (TypeError,ValueError): return None
def label(brand,name):
    n=re.sub(r'\s+',' ',fold(name)).strip(' ,.-'); b=re.sub(r'\s+',' ',fold((brand or '').split(',')[0])).strip(' ,.-')
    if len(re.findall('[a-z]',n))<3 or len(n)<0.6*len(name): return None
    w=set(re.findall(r'[a-z0-9]+',b)); return (n if not b or len(b)>32 or w<=set(re.findall(r'[a-z0-9]+',n)) else b+' '+n)[:90]
def sane(k,p,c,f):
    if max(p,c,f)>100.5 or k>905 or p+c+f>104: return False
    e=4*p+4*c+9*f; return abs(e-k)<=max(40,0.35*max(e,k)) or (k<e and c>0)
off={}; bad=0
for line in open(sys.argv[1]):
    code,brand,name,us,scans,serv,v=json.loads(line); code=re.sub(r'\D','',code or '').lstrip('0'); n=label(brand,name); v=[num(x) for x in v]
    if not 7<=len(code)<=14 or not n: bad+=1; continue
    q=[v[0]]+[x or 0 for x in v[1:4]]; ok=v[0] is not None and sane(*q) and not (v[0]==0 and sum(q)==0 and not re.search('water|soda|diet|zero|cola|tea|coffee|seltzer|sparkling|salt|sweetener|gum',n))
    scans=scans if us else scans//16  # the app is used in the US, so shops elsewhere should not crowd the top
    if code in off and off[code][1]>=scans: continue
    na=None if v[7] is None or v[7]>40 else v[7]*1000; sv=num(serv); off[code]=(n,scans,us,ok and [str(round(q[0])),*map(g,q[1:]),*map(g,v[4:7]),'' if na is None else str(round(na)),g(sv) if sv and sv<2000 else ''])
rows={}; named=new=0
def put(n,vals,pop,code):
    k='|'.join([n,*vals]); r=rows.setdefault(k,[0,set()]); r[0]=max(r[0],pop); code and r[1].add(code)
used=set()
for line in open(sys.argv[2]):
    *f,codes=line.rstrip('\n').split('|'); cs=codes.split()
    for c in cs or [None]:
        o=off.get(c)
        if o: used.add(c); named+=1; put(o[0],f[1:],o[1],c)
        else: put(f[0],f[1:],0,c)
MIN=int(os.environ.get('MIN','0'))
for c,(n,scans,us,vals) in off.items():
    if c in used or not vals or scans<MIN: continue
    new+=1; put(n,vals,scans,c)
L=sorted(f"{k}|{min(9,round(math.log2(p+1))) if p else ''}|{' '.join(sorted(c))}" for k,(p,c) in rows.items())
raw='\n'.join(L).encode('ascii','ignore'); z=gzip.compress(raw,9,mtime=0); open(out,'wb').write(z)
print('products',len(L),'barcodes',sum(len(c) for _,c in rows.values()),'named',named,'new',new,'skipped',bad,'raw MB',len(raw)/1e6,'gz MB',len(z)/1e6)
