import sys,json,re
from docx import Document
d=Document(sys.argv[1])
for i,p in enumerate(d.paragraphs):
 if p._p.xpath('.//w:drawing') or p.style.name=="Caption" or "جای تصویر" in p.text:
  print(i,repr(p.style.name),repr(p.text),len(p._p.xpath('.//w:drawing')))
