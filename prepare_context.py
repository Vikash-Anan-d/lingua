"""Build the optional English sentence model and small runtime chunks for Lingua.

Use Python 3.12 with onnx==1.18.0 onnxruntime==1.22.1 sentencepiece numpy.
The model and runtime ship separately from the browser source download.
"""
from pathlib import Path
import os, hashlib, gzip, tempfile, json, urllib.request

base=Path(__file__).resolve().parent/'dist/context'
base.mkdir(parents=True,exist_ok=True)
assets={
 'pc.onnx':('https://huggingface.co/1-800-BAD-CODE/punctuation_fullstop_truecase_english/resolve/main/punct_cap_seg_en.onnx','dd922d459da618cd324280889740608b76fb3e9e61d3f402291be1251f91421b'),
 's.model':('https://huggingface.co/1-800-BAD-CODE/punctuation_fullstop_truecase_english/resolve/main/spe_32k_lc_en.model','9e86d0263de80b3b68327a21f5350c8cdf846e4c4400253c9baf05e3d44871c3'),
 'ort-wasm-simd-threaded.wasm':('https://unpkg.com/onnxruntime-web@1.22.0/dist/ort-wasm-simd-threaded.wasm','71aef04959c5c1b6de461b6538e2058e306610034a85aad2742d0c7fd4533fe4')
}

def convert():
    import onnx as o, sentencepiece as sp, json,numpy as np
    from onnx import helper, TensorProto,numpy_helper
    from onnxruntime.quantization import quantize_dynamic,QuantType
    s=sp.SentencePieceProcessor(model_file='s.model')
    with open('pieces.json','w') as out: json.dump([[s.id_to_piece(i),round(s.get_score(i),6)] for i in range(s.vocab_size())],out,ensure_ascii=False,separators=(',',':'))
    m=o.load('pc.onnx')
    g=m.graph
    for i in g.initializer:
     if 'word_embeddings.weight' in i.name:
      assert list(i.dims)==[64000,512]
      i.CopyFrom(numpy_helper.from_array(numpy_helper.to_array(i)[:32000].copy(),i.name))
    # Expose the probability of a sentence boundary. Remove the capitalization and unused heads.
    del g.output[:]
    g.output.extend([helper.make_tensor_value_info('/Gather_output_0',TensorProto.FLOAT,['batch','length']),helper.make_tensor_value_info('post_preds',TensorProto.INT64,['batch','length'])])
    used={y.name for y in g.output}
    for n in list(g.node)[::-1]:
     if set(n.output)&used:used.update(n.input)
     else:g.node.remove(n)
    for i in list(g.initializer):
     if i.name not in used:g.initializer.remove(i)
    o.checker.check_model(m)
    o.save(m,'small.onnx')
    del m,g
    quantize_dynamic('small.onnx','tiny.onnx',op_types_to_quantize=['MatMul','Gather'],weight_type=QuantType.QUInt8,per_channel=True)

def pack():
    manifest={}
    for key,asset in [('weights','tiny.onnx'),('vocab','pieces.json'),('runtime','ort-wasm-simd-threaded.wasm')]:
        parts=manifest[key]=[]
        data=gzip.compress(Path(asset).read_bytes(),compresslevel=5,mtime=0)
        size=8*1024*1024
        for i in range(0,len(data),size):
            part=data[i:i+size]
            name=key+'-'+hashlib.sha256(part).hexdigest()[:16]+'.bin'
            (base/name).write_bytes(part)
            parts.append([name,len(part)])
    (base/'files.js').write_text('export default '+json.dumps(manifest,separators=(',',':'))+';\n')
    print('Packed',sum(size for parts in manifest.values() for _,size in parts),'bytes')

if __name__=='__main__':
    with tempfile.TemporaryDirectory() as tmp:
        cwd=Path.cwd()
        try:
            os.chdir(tmp)
            for name,(url,checksum) in assets.items():
                urllib.request.urlretrieve(url,name)
                if hashlib.sha256(Path(name).read_bytes()).hexdigest()!=checksum:raise ValueError(name)
            convert()
            pack()
        finally:
            os.chdir(cwd)
