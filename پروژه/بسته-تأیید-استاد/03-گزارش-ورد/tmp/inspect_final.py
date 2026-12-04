import sys,json
from docx import Document
d=Document(sys.argv[1])
rows=[]
for i,p in enumerate(d.paragraphs):
 if p.text.strip() or len(p._p.xpath('.//w:drawing')):
  rows.append((i,p.style.name,p.text.strip()[:180],len(p._p.xpath('.//w:drawing')),len(p._p.xpath('.//w:bookmarkStart'))))
print(json.dumps((len(d.paragraphs),len(d.tables),rows),ensure_ascii=True))
