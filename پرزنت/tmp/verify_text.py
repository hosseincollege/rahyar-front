from pathlib import Path
import json,re
p=Path(r'C:\projects\rahyar\rahyar-front\پرزنت\متن ارائه.txt')
s=p.read_text(encoding='utf-8')
print(json.dumps({'chars':len(s),'slides':len(re.findall(r'(?m)^اسلاید [۰-۹]+$',s)),'labels':{k:len(re.findall(k,s)) for k in ['عنوان اسلاید:','متن روی اسلاید:','توضیحی که می‌گویم:','فن مذاکره‌ای که اجرا می‌کنم:','نحوهٔ اجرا:']},'has_old_slogan':'از خرابی تا پیگیری روشن' in s,'first_block':s[s.index('اسلاید ۱\n'):s.index('اسلاید ۲\n')]},ensure_ascii=True))
