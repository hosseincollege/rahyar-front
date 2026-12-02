from pathlib import Path
import json,re
p=Path(r'C:\projects\rahyar\rahyar-front\پرزنت\متن ارائه.txt')
s=p.read_text(encoding='utf-8')
slides=[]
for m in re.finditer(r'(?ms)^اسلاید\s+\d+\s+—\s+(?P<title>[^\r\n]+)\r?\n(?P<body>.*?)(?=^اسلاید\s+\d+\s+—|\Z)',s):
    slides.append({'title':m.group('title').strip(),'content':m.group('body').strip()})
assert len(slides)==10, len(slides)
out=p.parent/'tmp'/'slides.json'
out.write_text(json.dumps(slides,ensure_ascii=False),encoding='utf-8')
print('slides',len(slides),'first',json.dumps(slides[0]['title'],ensure_ascii=True),'content_lengths',[len(x['content']) for x in slides])
