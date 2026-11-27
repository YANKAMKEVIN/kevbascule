#!/usr/bin/env bash
# Usage : tools/vizall.sh "1-3" "1-5 g" ...  -> /tmp/vizs.png
rm -f tools/out/viz-*.ppm
for a in "$@"; do npx tsx tools/viz.ts $a & done; wait
python3 -c "
from PIL import Image,ImageDraw; import glob
fs=sorted(glob.glob('tools/out/viz-*.ppm')); W=512;H=288
sheet=Image.new('RGB',(W*2+10,(H+20)*((len(fs)+1)//2)))
d=ImageDraw.Draw(sheet)
for i,f in enumerate(fs):
  x=(i%2)*(W+10); y=(i//2)*(H+20); sheet.paste(Image.open(f),(x,y+20)); d.text((x+4,y+4),f,fill=(255,255,255))
sheet.save('/tmp/vizs.png')"
