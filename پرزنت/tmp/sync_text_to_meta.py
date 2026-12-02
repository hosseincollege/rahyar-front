from pathlib import Path
import json,re
text_path=Path(r'C:\projects\rahyar\rahyar-front\پرزنت\متن ارائه.txt')
lesson_path=Path(r'C:\projects\metaPersonal\src\lessons\university\5- اصول و فنون مذاکره.js')
s=text_path.read_text(encoding='utf-8')
pat=re.compile(r'(?ms)^اسلاید (?P<num>[۰-۹]+)\nعنوان اسلاید: (?P<title>[^\r\n]+)\nمتن روی اسلاید:\n(?P<copy>.*?)\nفن مذاکره‌ای که اجرا می‌کنم: (?P<tech>.*?)\nتوضیحی که می‌گویم:\n«(?P<speech>.*?)»\nنحوهٔ اجرا: (?P<cue>.*?)(?=\n\nاسلاید [۰-۹]+\n|\Z)')
items=list(pat.finditer(s))
if len(items)!=10: raise SystemExit(f'Expected 10 formatted slides, found {len(items)}')
lesson=lesson_path.read_text(encoding='utf-8-sig')
marker='title: "4- ارائه محصول رهیار"'
start=lesson.find(marker)
if start<0: raise SystemExit('MetaPersonal presentation section not found')
sub=re.search(r'subtopics\s*:\s*\[',lesson[start:])
if not sub: raise SystemExit('MetaPersonal child slides not found')
item_start=start+sub.end()
obj=re.compile(r'(?m)^(?P<indent>[ \t]*)title:\s*("(?:\\.|[^"\\])*"),\s*\r?\n(?P=indent)content:\s*("(?:\\.|[^"\\])*")')
found=list(obj.finditer(lesson,item_start))
if len(found)!=10: raise SystemExit(f'Expected 10 MetaPersonal child entries, found {len(found)}')
for i in range(9,-1,-1):
    m=found[i]; x=items[i]
    title=x.group('title').strip()
    content=f'[فنون: {x.group("tech").strip()}]\n«{x.group("speech").strip()}»\n[اجرای ارائه: {x.group("cue").strip()}]'
    indent=m.group('indent')
    replacement=f'{indent}title: {json.dumps(title,ensure_ascii=False)},\n{indent}content: {json.dumps(content,ensure_ascii=False)}'
    lesson=lesson[:m.start()]+replacement+lesson[m.end():]
lesson_path.write_text(lesson,encoding='utf-8')
print(json.dumps({'formatted_slides':len(items),'updated_metaverse_entries':len(found),'slide_titles':[x.group('title').strip() for x in items]},ensure_ascii=True))
