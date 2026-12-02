from pathlib import Path
import json,re,sys
from pptx import Presentation
base=Path(r'C:\projects\rahyar\rahyar-front\پرزنت')
expected=json.loads((base/'tmp'/'slides.json').read_text(encoding='utf-8'))
lesson=Path(r'C:\projects\metaPersonal\src\lessons\university\5- اصول و فنون مذاکره.js').read_text(encoding='utf-8-sig')
marker=lesson.find('title: "4- ارائه محصول رهیار"')
sub=lesson.find('subtopics: [',marker)
pat=re.compile(r'(?m)^\s*title:\s*("(?:\\.|[^"\\])*")\s*,\s*\r?\n\s*content:\s*("(?:\\.|[^"\\])*")')
found=[(json.loads(m.group(1)),json.loads(m.group(2))) for m in pat.finditer(lesson,sub)]
prs=Presentation(str(base/'معرفی-رهیار-اصول-و-فنون-مذاکره.pptx'))
errors=[]
if len(found)!=10: errors.append(f'metaverse entries={len(found)}')
for i,x in enumerate(expected):
    if i>=len(found): break
    t,c=found[i]
    if t!=x['title']: errors.append(f'slide {i+1} metaverse title mismatch')
    if c!=x['content']: errors.append(f'slide {i+1} metaverse script mismatch')
    s=prs.slides[i]
    note=s.notes_slide.notes_text_frame.text.replace('\r','\n').strip()
    want=x['content'].replace('\r','\n').strip()
    if note!=want: errors.append(f'slide {i+1} speaker note mismatch len={len(note)} vs {len(want)}')
    texts=[sh.text.strip() for sh in s.shapes if sh.has_text_frame and sh.text.strip()]
    if x['title'] not in texts: errors.append(f'slide {i+1} visible title missing')
legacy='از خرابی تا پیگیری روشن'
allfiles=(base/'متن ارائه.txt').read_text(encoding='utf-8')+lesson
for s in prs.slides:
    if s.has_notes_slide: allfiles+=s.notes_slide.notes_text_frame.text
if legacy in allfiles: errors.append('old cover phrase remains')
print(json.dumps({'slides':len(prs.slides),'meta_entries':len(found),'mismatches':errors},ensure_ascii=True))
