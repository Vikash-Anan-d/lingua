"""Pack the quantized English model. Requires Python 3.11+, numpy, onnx."""
import hashlib, json, gzip, sys, urllib.request, tempfile
from pathlib import Path
import numpy as np
import onnx
from onnx import helper as H

base = Path(__file__).resolve().parent/'dist'/'english'
revision = '51eefc0af78b103839eda9e7e4f4186acc6517fe'
files = {
    'onnx/encoder_model_quantized.onnx':'6e8001198c490bbae018c0044f630c2915efb826bad957006ce36152d0ab2a10',
    'onnx/decoder_model_merged_quantized.onnx':'dd4761a3f7add26afda3512abff4706920404c2517e85a9f2ff090b0c0987909',
    'tokenizer.json':'5eb60cec1e77aeeb6869a2bb5a8e01a84c3fe5d072d75369343021fe6f5310d0',
    'config.json':'c8a0de5ed8a083565a4319db29d0c210fda35b4d6076c2d711cae53ae00f3cb1'
}

def encoder(data):
    # Slice positional embeddings to the actual padded feature length. A
    # short turn should not need 30 seconds of padded audio on a mobile CPU.
    model=onnx.load_model_from_string(data)
    graph=model.graph
    name='embed_positions.weight'
    weight=next(f for f in graph.initializer if f.name==name)
    weight.name='full_positions'
    index,node=next((i,n) for i,n in enumerate(graph.node) if name in n.input)
    other=next(s for s in node.input if s!=name)
    for n,t in [('start',[0]),('axis',[0]),('index',[1])]:
        graph.initializer.append(onnx.numpy_helper.from_array(np.array(t,dtype='int64'),name='dyn_'+n))
    ops=[H.make_node('Shape',[other],['conv_dims']),
         H.make_node('Gather',['conv_dims','dyn_index'],['seq_length'],axis=0),
         H.make_node('Slice',['full_positions','dyn_start','seq_length','dyn_axis'],[name])]
    for k,n in enumerate(ops):
        graph.node.insert(index+k,n)
    # Remove the fixed 1500-frame annotations from intermediate tensors too.
    for value in [*graph.value_info, *graph.output]:
        for dim in value.type.tensor_type.shape.dim:
            if dim.dim_value==1500:
                dim.dim_param='encoded_frames'
    onnx.checker.check_model(model)
    return model.SerializeToString()

def prepare(folder):
    assets={}
    for name,sha in files.items():
        path=folder/Path(name).name
        if not path.exists():
            url='https://huggingface.co/onnx-community/whisper-base.en/resolve/'+revision+'/'+name
            urllib.request.urlretrieve(url,path)
        data=path.read_bytes()
        if hashlib.sha256(data).hexdigest()!=sha:raise ValueError(name)
        assets[path.name]=data
    vocab=json.loads(assets['tokenizer.json'])['model']['vocab']
    pieces=['']*50257
    for word,i in vocab.items():
        if i<len(pieces):pieces[i]=word
    meta={'vocab':pieces,'suppress':json.loads(assets['config.json'])['suppress_tokens']}
    pack={'encoder':encoder(assets['encoder_model_quantized.onnx']),
          'decoder':assets['decoder_model_merged_quantized.onnx'],
          'meta':json.dumps(meta,ensure_ascii=False,separators=(',',':')).encode()}
    manifest={}
    for name,contents in pack.items():
        data=gzip.compress(contents,compresslevel=5,mtime=0)
        parts=manifest[name]=[]
        size=8*1024*1024
        for i in range(0,len(data),size):
            part=data[i:i+size]
            fn=name+'-'+hashlib.sha256(part).hexdigest()[:16]+'.bin'
            (base/fn).write_bytes(part)
            parts.append([fn,len(part)])
    (base/'files.js').write_text('export default '+json.dumps(manifest,separators=(',',':'))+';\n')
    print(sum(n for p in manifest.values() for _,n in p),'bytes')
if __name__=='__main__':
    with tempfile.TemporaryDirectory() as tmp:
        prepare(Path(sys.argv[1] if len(sys.argv)>1 else tmp))
