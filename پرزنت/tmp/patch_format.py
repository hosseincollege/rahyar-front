from pathlib import Path
p=Path(r'C:\projects\rahyar\rahyar-front\پرزنت\tmp\format_text.py')
s=p.read_text(encoding='utf-8-sig')
s=s.replace('    blocks.append(\n        f\'اسلاید {"۰۱۲۳۴۵۶۷۸۹"[i+1]}\\n\'', '    num = str(i+1).translate(str.maketrans("0123456789", "۰۱۲۳۴۵۶۷۸۹"))\n    blocks.append(\n        f\'اسلاید {num}\\n\'')
p.write_text(s,encoding='utf-8')
