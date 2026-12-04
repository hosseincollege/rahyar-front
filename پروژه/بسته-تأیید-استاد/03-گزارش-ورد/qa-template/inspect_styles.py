import sys,json
from docx import Document
d=Document(sys.argv[1])
names=["Normal","Title","Subtitle","Heading 1","Heading 2","Heading 3","متن اصلی","چکیده","Caption","toc 1","toc 2","toc 3","table of figures","titrfaree"]
out=[]
for n in names:
 if n in d.styles:
  s=d.styles[n]; f=s.paragraph_format
  out.append((s.name,s.style_id,s.type.name,s.font.name,s.font.size.pt if s.font.size else None,s.font.bold,str(f.alignment),str(f.line_spacing),f.space_before.pt if f.space_before else None,f.space_after.pt if f.space_after else None,f.first_line_indent.inches if f.first_line_indent else None))
print(json.dumps(out,ensure_ascii=True))
