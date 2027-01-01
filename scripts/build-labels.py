#!/usr/bin/env python3
"""Turn src/data/food-labels.json into text embeddings for the photo AI. Needs onnxruntime, tokenizers, numpy.
usage: build-labels.py <siglip2 text_model_int8.onnx> <tokenizer.json>   (from onnx-community/siglip2-base-patch16-224-ONNX)"""
import json,os,sys,numpy as np,onnxruntime as ort
from tokenizers import Tokenizer
root=os.path.dirname(os.path.abspath(__file__))+'/..'; L=[x[0] for x in json.load(open(root+'/src/data/food-labels.json'))]
# Rows after the foods catch pictures with no food in them.
NOT=['a person','a room','a street','a document with text','an animal','an empty plate','a product package','a screenshot of a phone','a landscape','a car']
tk=Tokenizer.from_file(sys.argv[2]); tk.enable_padding(length=64); tk.enable_truncation(64); s=ort.InferenceSession(sys.argv[1]); out=[]; ts=[f'this is a photo of {x}.' for x in L]+NOT
for i in range(0,len(ts),32):
    v=s.run(['pooler_output'],{'input_ids':np.array([e.ids for e in tk.encode_batch(ts[i:i+32])],np.int64)})[0]; out.append(v/np.linalg.norm(v,axis=1,keepdims=True))
np.concatenate(out).astype('<f4').tofile(root+'/public/ai/labels.bin')
