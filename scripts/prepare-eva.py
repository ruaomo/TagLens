"""Convert the pinned WD EVA02 Large v3 release to browser shards.
Usage: python scripts/prepare-eva.py DIR (onnx 1.18, onnxruntime 1.22.1).
Download model.onnx and selected_tags.csv from the source revision in
public/licenses/notice.txt into DIR before running.
"""
import csv, hashlib,json,sys
from pathlib import Path
from onnxruntime.quantization import quantize_dynamic,QuantType
folder=Path(sys.argv[1])
engine=Path(__file__).resolve().parents[1]/'public/engine'
source=folder/'model.onnx'
with source.open('rb') as f:
    assert hashlib.file_digest(f,'sha256').hexdigest()=='9e768793060c7939b277ccb382783e8670e8a042d29d77aa736be0c8cc898bfc'
with (folder/'selected_tags.csv').open() as f:
    rows=[(row['name'],int(row['category'])) for row in csv.DictReader(f)]
assert rows==[(r[0],r[1]) for r in json.loads((engine/'labels.json').read_text())]
# Use only the weight tensors from ORT dynamic quantization. In EVA02,
# dynamic activation rounding can suppress even the strongest tags.
import onnx,sys
from onnx import helper
def unpack(m):
 nodes=[];nq=0
 for n in m.graph.node:
    if n.op_type=='MatMulInteger':
        x,w,_,z=n.input
        q=w.removesuffix('_quantized');t=q+'_decoded'
        nodes.append(helper.make_node('DequantizeLinear',[w,q+'_scale',z],[t],axis=1,name=n.name+'_restore'))
        nodes.append(helper.make_node('MatMul',[x.removesuffix('_quantized'),t],[n.output[0].removesuffix('_output_quantized')],name=n.name.removesuffix('_quant')))
        nq+=1
    elif n.op_type=='DynamicQuantizeLinear' or n.name.endswith(('_quant_scales_mul','_output_quantized_cast','_quant_output_scale_mul')):continue
    else:nodes.append(n)
 assert nq==169
 del m.graph.node[:];m.graph.node.extend(nodes)
 del m.graph.value_info[:]
 onnx.checker.check_model(m)
 return m
target=folder/'eva-int8.onnx'
if not target.exists():
    quantize_dynamic(str(source),str(target),per_channel=True,weight_type=QuantType.QInt8,op_types_to_quantize=['MatMul','Gemm'])
with target.open('rb') as f:
    assert hashlib.file_digest(f,'sha256').hexdigest()=='8e6cdf601e2a8ff4c67562b058ee7865c6c6cceaae5a44b388ec29ed7fbb96c4'
model=unpack(onnx.load(str(target)))
target=folder/'eva-weight.onnx'
onnx.save(model,str(target))
with target.open('rb') as f:
    assert hashlib.file_digest(f,'sha256').hexdigest()=='2433dd813b81aee3ae91f41f96fb730939e49099fbf7f7ee28a02406950f1092'
with target.open('rb') as f:
    for i,part in enumerate(iter(lambda:f.read(12500000),b'')):
        (engine.parents[1]/'model-source'/f'eva32-{i:02d}.bin').write_bytes(part)
