from pathlib import Path
p=Path(r'C:\projects\rahyar\rahyar-front\پرزنت\tmp\revise_deliverables.py')
lines=p.read_text(encoding='utf-8-sig').splitlines()
for i,l in enumerate(lines):
    if l.startswith('pattern = re.compile('):
        lines[i] = '''pattern = re.compile(r'(?m)^(?P<indent>[ \\t]*)"?title"?\\s*:\\s*"(?P<title>(?:\\\\.|[^"\\\\])*)"\\s*,\\s*\\r?\\n(?P=indent)"?content"?\\s*:\\s*"(?:\\\\.|[^"\\\\])*"')'''
    if 'replacement = f' in l:
        lines[i] = '''    replacement = f'{indent}title: {json.dumps(title, ensure_ascii=False)},\\n{indent}content: {json.dumps(content, ensure_ascii=False)}' '''.rstrip()
p.write_text('\n'.join(lines)+'\n',encoding='utf-8')
