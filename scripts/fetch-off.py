#!/usr/bin/env python3
"""Reads only the needed columns of the Open Food Facts export (about 600 MB of 8 GB) into a jsonl file for build-brands.py. Needs pyarrow.
usage: fetch-off.py <off.jsonl>"""
import io,urllib.request,pyarrow.parquet as pq,sys
U='https://huggingface.co/datasets/openfoodfacts/product-database/resolve/main/food.parquet'
class R(io.RawIOBase):
    def __init__(s):
        r=urllib.request.urlopen(urllib.request.Request(U,method='HEAD'));s.n=int(r.headers['Content-Length']);s.p=0;s.u=r.geturl();s.t=0
    def seekable(s):return True
    def readable(s):return True
    def tell(s):return s.p
    def seek(s,o,w=0): s.p=o if w==0 else s.p+o if w==1 else s.n+o;return s.p
    def read(s,n=-1):
        if n<0:n=s.n-s.p
        if n==0:return b''
        for k in range(4):
            try: b=urllib.request.urlopen(urllib.request.Request(s.u,headers={'Range':f'bytes={s.p}-{s.p+n-1}'}),timeout=120).read();break
            except Exception as e:
                if k==3: raise
        s.p+=len(b);s.t+=len(b);return b
import json,threading,pyarrow.parquet as pq,time
from concurrent.futures import ThreadPoolExecutor
COL=['code','brands','product_name','countries_tags','unique_scans_n','serving_quantity','nutriments.list.element.name','nutriments.list.element.100g','nutriments.list.element.value']
K={'energy-kcal':0,'proteins':1,'carbohydrates':2,'fat':3,'fiber':4,'sugars':5,'saturated-fat':6,'sodium':7}
L=threading.local();md=pq.ParquetFile(R()).metadata;N=md.num_row_groups
out=open(sys.argv[1],'w');lk=threading.Lock();fail=[]
def one(g):
    for a in range(4):
        try:
            if not hasattr(L,'p'): L.p=pq.ParquetFile(R(),metadata=md,pre_buffer=True)
            t=L.p.read_row_group(g,columns=COL,use_threads=False).to_pylist();break
        except Exception as e:
            if hasattr(L,'p'): del L.p
            if a==3: fail.append((g,str(e)[:100]));return
            time.sleep(1+a*2)
    r=[]
    for x in t:
        us='en:united-states' in (x['countries_tags'] or []);sc=x['unique_scans_n'] or 0
        if not us and sc<20: continue
        n=x['product_name'] or []; nm=next((z['text'] for z in n if z['lang']=='en'),None) or next((z['text'] for z in n if z['lang']=='main'),None)
        v=[None]*8
        for z in x['nutriments'] or []:
            i=K.get(z['name'])
            if i is not None: v[i]=z['100g']
        if nm and v[0] is not None: r.append([x['code'],x['brands'],nm,us,sc,x['serving_quantity'],v])
    with lk:
        for y in r: out.write(json.dumps(y,ensure_ascii=False)+'\n')
t0=time.time()
with ThreadPoolExecutor(32) as ex:
    for i,_ in enumerate(ex.map(one,range(N))):
        if i%500==0: print(i,round(time.time()-t0),flush=True)
print('done',round(time.time()-t0),fail[:5],len(fail))
