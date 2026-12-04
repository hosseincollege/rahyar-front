from pathlib import Path
from copy import deepcopy
import re, sys, json, hashlib, zipfile, shutil
from docx import Document
from docx.shared import Inches, Pt, Cm, RGBColor, Twips
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK, WD_TAB_ALIGNMENT, WD_TAB_LEADER
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from PIL import Image, ImageDraw, ImageFont
import arabic_reshaper
from bidi.algorithm import get_display

ROOT = Path(r"C:\projects\rahyar\rahyar-front\پروژه")
PACK = ROOT / "بسته-تأیید-استاد"
OUT = PACK / "03-گزارش-ورد"
TMP = OUT / "tmp"
TEMPLATE = ROOT / "Family-Name-PROJECT-withOstad-Date.docx"
SOURCE = OUT / "پیش‌نویس-محتوای-گزارش.md"
FINAL = OUT / "گزارش-پروژه-رهیار.docx"
SKILL = Path(r"C:\Users\gigabyte\.gapcode\plugins\cache\gapgpt\documents\26.722.10000\skills\documents")
sys.path.insert(0, str(SKILL / "scripts"))
from fa_docx import set_rtl_paragraph, set_rtl_table, set_font, set_rtl_styles

FONT_REG = SKILL / "assets" / "fonts" / "Vazirmatn-Regular.ttf"
FONT_BOLD = SKILL / "assets" / "fonts" / "Vazirmatn-Bold.ttf"
ACCENT = "234A73"
LIGHT = "EAF0F6"
INK = "#202B36"


def qtext(p, text, style=None, size=14, bold=False, align=WD_ALIGN_PARAGRAPH.JUSTIFY,
          before=0, after=6, first=0.38, keep=False, color=INK):
    p.style = style or "متن اصلی"
    p.clear()
    p.alignment = align
    pf = p.paragraph_format
    pf.line_spacing = 1.0
    pf.space_before = Pt(before)
    pf.space_after = Pt(after)
    pf.first_line_indent = Inches(first) if first else None
    pf.keep_with_next = keep
    runs = re.split(r"(\*\*.*?\*\*|`.*?`)", text)
    for part in runs:
        if not part:
            continue
        strong = part.startswith("**") and part.endswith("**")
        code = part.startswith("`") and part.endswith("`")
        raw = part[2:-2] if strong else (part[1:-1] if code else part)
        r = p.add_run(raw)
        r.bold = bold or strong
        r.font.name = "Times New Roman" if code or re.fullmatch(r"[\x00-\x7f]+", raw or "") else "Vazirmatn"
        r.font.size = Pt(12 if code or re.fullmatch(r"[\x00-\x7f]+", raw or "") else size)
        if color:
            r.font.color.rgb = RGBColor.from_string(color.lstrip("#"))
        set_font(r, "Vazirmatn", 12 if code else size)
        rPr = r._element.get_or_add_rPr()
        rtl = rPr.find(qn("w:rtl"))
        if rtl is None:
            rtl = OxmlElement("w:rtl")
            rPr.append(rtl)
        if code:
            r.font.name = "Consolas"
            set_font(r, "Consolas", 10)
    set_rtl_paragraph(p, font="Vazirmatn", size=size)
    return p


def add_p(doc, text="", **kw):
    return qtext(doc.add_paragraph(), text, **kw)


def set_cell_shading(cell, fill):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = tcPr.find(qn("w:shd"))
    if shd is None:
        shd = OxmlElement("w:shd")
        tcPr.append(shd)
    shd.set(qn("w:fill"), fill)


def set_table_geometry(table, widths):
    table.autofit = False
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    tblPr = table._tbl.tblPr
    tblW = tblPr.find(qn("w:tblW"))
    if tblW is None:
        tblW = OxmlElement("w:tblW")
        tblPr.append(tblW)
    tblW.set(qn("w:w"), str(sum(widths)))
    tblW.set(qn("w:type"), "dxa")
    layout = tblPr.find(qn("w:tblLayout"))
    if layout is None:
        layout = OxmlElement("w:tblLayout")
        tblPr.append(layout)
    layout.set(qn("w:type"), "fixed")
    grid = table._tbl.tblGrid
    for child in list(grid):
        grid.remove(child)
    for width in widths:
        col = OxmlElement("w:gridCol")
        col.set(qn("w:w"), str(width))
        grid.append(col)
    for row in table.rows:
        for i, cell in enumerate(row.cells):
            cell.width = Twips(widths[i])
            tcW = cell._tc.get_or_add_tcPr().find(qn("w:tcW"))
            if tcW is None:
                tcW = OxmlElement("w:tcW")
                cell._tc.get_or_add_tcPr().append(tcW)
            tcW.set(qn("w:w"), str(widths[i]))
            tcW.set(qn("w:type"), "dxa")
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
            margins = cell._tc.get_or_add_tcPr().find(qn("w:tcMar"))
            if margins is None:
                margins = OxmlElement("w:tcMar")
                cell._tc.get_or_add_tcPr().append(margins)
            for side in ("top", "start", "bottom", "end"):
                node = margins.find(qn("w:" + side))
                if node is None:
                    node = OxmlElement("w:" + side)
                    margins.append(node)
                node.set(qn("w:w"), "100")
                node.set(qn("w:type"), "dxa")
    set_rtl_table(table, font="Vazirmatn")


def add_table(doc, rows, widths, header=True, font_size=11):
    table = doc.add_table(rows=len(rows), cols=len(widths))
    table.style = "Table Grid"
    set_table_geometry(table, widths)
    for ri, rowdata in enumerate(rows):
        for ci, value in enumerate(rowdata):
            cell = table.cell(ri, ci)
            cell.text = ""
            p = cell.paragraphs[0]
            qtext(p, str(value), style="Normal", size=font_size, bold=(header and ri == 0),
                  align=WD_ALIGN_PARAGRAPH.RIGHT if ci == 0 else WD_ALIGN_PARAGRAPH.CENTER,
                  before=1, after=1, first=0)
            if header and ri == 0:
                set_cell_shading(cell, ACCENT)
                for run in p.runs:
                    run.font.color.rgb = RGBColor(255, 255, 255)
            elif ri % 2 == 0:
                set_cell_shading(cell, LIGHT)
    if header:
        trPr = table.rows[0]._tr.get_or_add_trPr()
        repeat = OxmlElement("w:tblHeader")
        repeat.set(qn("w:val"), "true")
        trPr.append(repeat)
    set_rtl_table(table, font="Vazirmatn")
    doc.add_paragraph()
    return table


def add_field(run_parent, instruction):
    fld = OxmlElement("w:fldSimple")
    fld.set(qn("w:instr"), instruction)
    r = OxmlElement("w:r")
    t = OxmlElement("w:t")
    t.text = "1"
    r.append(t)
    fld.append(r)
    run_parent._p.append(fld)


def add_bookmark(p, name, bid):
    start = OxmlElement("w:bookmarkStart")
    start.set(qn("w:id"), str(bid))
    start.set(qn("w:name"), name)
    end = OxmlElement("w:bookmarkEnd")
    end.set(qn("w:id"), str(bid))
    p._p.insert(0, start)
    p._p.append(end)


def create_num_instance(doc, kind="decimal"):
    numbering=doc.part.numbering_part.element
    absids=[int(x.get(qn("w:abstractNumId"))) for x in numbering.findall(qn("w:abstractNum"))]
    numids=[int(x.get(qn("w:numId"))) for x in numbering.findall(qn("w:num"))]
    abstract_id=max(absids,default=0)+1
    abstract=OxmlElement("w:abstractNum"); abstract.set(qn("w:abstractNumId"),str(abstract_id))
    multi=OxmlElement("w:multiLevelType"); multi.set(qn("w:val"),"singleLevel"); abstract.append(multi)
    lvl=OxmlElement("w:lvl"); lvl.set(qn("w:ilvl"),"0")
    start=OxmlElement("w:start"); start.set(qn("w:val"),"1"); lvl.append(start)
    fmt=OxmlElement("w:numFmt"); fmt.set(qn("w:val"),"bullet" if kind=="bullet" else "decimal"); lvl.append(fmt)
    marker=OxmlElement("w:lvlText"); marker.set(qn("w:val"),"•" if kind=="bullet" else "%1."); lvl.append(marker)
    jc=OxmlElement("w:lvlJc"); jc.set(qn("w:val"),"right"); lvl.append(jc)
    ppr=OxmlElement("w:pPr"); ind=OxmlElement("w:ind"); ind.set(qn("w:right"),"720"); ind.set(qn("w:hanging"),"360"); ppr.append(ind); lvl.append(ppr)
    rpr=OxmlElement("w:rPr"); fonts=OxmlElement("w:rFonts"); fonts.set(qn("w:ascii"),"Vazirmatn"); fonts.set(qn("w:hAnsi"),"Vazirmatn"); fonts.set(qn("w:cs"),"Vazirmatn"); rpr.append(fonts); lvl.append(rpr)
    abstract.append(lvl); numbering.append(abstract)
    num_id=max(numids,default=0)+1
    num=OxmlElement("w:num"); num.set(qn("w:numId"),str(num_id))
    absref=OxmlElement("w:abstractNumId"); absref.set(qn("w:val"),str(abstract_id)); num.append(absref); numbering.append(num)
    return num_id


def apply_num(p, num_id):
    ppr=p._p.get_or_add_pPr()
    old_numpr=ppr.find(qn("w:numPr"))
    if old_numpr is not None: ppr.remove(old_numpr)
    numpr=OxmlElement("w:numPr"); ppr.append(numpr)
    ilvl=OxmlElement("w:ilvl"); ilvl.set(qn("w:val"),"0")
    num=OxmlElement("w:numId"); num.set(qn("w:val"),str(num_id))
    numpr.append(ilvl); numpr.append(num)


def strip_heading_number(text):
    return re.sub(r"^[0-9۰-۹]+[ـ-][0-9۰-۹]+(?:[ـ-][0-9۰-۹]+)*\s*", "", text)


def format_heading_number(text):
    m=re.match(r"^([\u06F0-\u06F9]+)[\u0640-]([\u06F0-\u06F9]+)(.*)$", text)
    if m:
        return m.group(2)+"\u0640"+m.group(1)+m.group(3)
    return text


def add_caption(doc, label, text, bookmark, bid):
    p = doc.add_paragraph(style="Caption")
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(2)
    p.paragraph_format.space_after = Pt(10)
    lead = p.add_run(label + "؛ ")
    lead.bold = True
    body = p.add_run(text)
    for r in (lead, body):
        set_font(r, "Vazirmatn", 11)
        rPr = r._element.get_or_add_rPr()
        rPr.append(OxmlElement("w:rtl"))
    set_rtl_paragraph(p, font="Vazirmatn", size=11)
    add_bookmark(p, bookmark, bid)
    return p


def add_figure(doc, image_path, label, caption, bookmark, bid, width=6.0):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(4)
    p.paragraph_format.space_after = Pt(0)
    p.add_run().add_picture(str(image_path), width=Inches(width))
    add_caption(doc, label, caption, bookmark, bid)


def add_list_field(doc, title, entries):
    title_p = doc.add_paragraph(style="Title")
    qtext(title_p, title, style="Title", size=16, bold=True,
          align=WD_ALIGN_PARAGRAPH.CENTER, before=8, after=14, first=0, keep=True, color=ACCENT)
    for label, bookmark in entries:
        p = doc.add_paragraph()
        p.style = "table of figures"
        p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        p.paragraph_format.tab_stops.add_tab_stop(Inches(6.0), WD_TAB_ALIGNMENT.LEFT, WD_TAB_LEADER.DOTS)
        p.paragraph_format.space_after = Pt(3)
        r = p.add_run(label + "\t")
        set_font(r, "Vazirmatn", 10.5)
        rPr = r._element.get_or_add_rPr(); rPr.append(OxmlElement("w:rtl"))
        add_field(p, "PAGEREF " + bookmark + " \\h")
        set_rtl_paragraph(p, font="Vazirmatn", size=10.5)
    doc.add_page_break()


def fnt(size, bold=False):
    return ImageFont.truetype(str(FONT_BOLD if bold else FONT_REG), size=size)


def draw_rtl(draw, xy, text, size=26, fill=INK, bold=False, anchor="mm"):
    if isinstance(fill,str) and not fill.startswith("#"):
        fill="#"+fill
    shaped=get_display(arabic_reshaper.reshape(text))
    draw.text(xy, shaped, font=fnt(size, bold), fill=fill, anchor=anchor)


def box(draw, xy, text, sub=None, fill="#F4F7FA", outline="#8AA2BB", size=28):
    draw.rounded_rectangle(xy, radius=20, fill=fill, outline=outline, width=3)
    x=(xy[0]+xy[2])//2; y=(xy[1]+xy[3])//2
    draw_rtl(draw, (x,y-17 if sub else y), text, size=size, bold=True)
    if sub:
        draw_rtl(draw, (x,y+24), sub, size=max(18,size-8), fill="#526273")


def arrow(draw, a, b, color="#496A87", width=5):
    draw.line((a,b), fill=color, width=width)
    import math
    ang=math.atan2(b[1]-a[1], b[0]-a[0]); L=20
    p1=(b[0]-L*math.cos(ang-0.45),b[1]-L*math.sin(ang-0.45))
    p2=(b[0]-L*math.cos(ang+0.45),b[1]-L*math.sin(ang+0.45))
    draw.polygon((b,p1,p2), fill=color)


def diagrams():
    TMP.mkdir(parents=True, exist_ok=True)
    # Architecture
    im=Image.new("RGB",(1800,1100),"white"); d=ImageDraw.Draw(im)
    draw_rtl(d,(900,65),"معماری مفهومی رهیار و مرزهای داده",38,ACCENT,True)
    box(d,(70,250,470,440),"کاربر مجاز","مرورگر وب",size=30)
    box(d,(650,190,1130,400),"رابط رهیار","Next.js · React · TypeScript",fill="#EAF2FA",size=30)
    box(d,(650,525,1130,735),"API رهیار","NestJS · JWT · کنترل دسترسی",fill="#EAF2FA",size=30)
    box(d,(1310,525,1730,735),"PostgreSQL","Prisma ORM",fill="#EEF5EE",size=30)
    box(d,(70,735,470,925),"SolarWinds","پایش بیرونی با SNMP",fill="#FFF4E7",size=30)
    box(d,(650,800,1130,1000),"افزونهٔ Chrome","خواندن DOM و انتخاب موقت",fill="#F5F0FA",size=28)
    box(d,(1310,190,1730,400),"فرم CRM","انتقال فیلدهای پشتیبانی‌شده",fill="#F5F0FA",size=27)
    arrow(d,(470,345),(650,300)); arrow(d,(890,400),(890,525)); arrow(d,(1130,630),(1310,630))
    arrow(d,(470,825),(650,890))
    d.line(((650,350),(500,350),(500,900)),fill="#496A87",width=5)
    arrow(d,(500,900),(650,900))
    d.line(((1130,900),(1210,900),(1210,290)),fill="#496A87",width=5)
    arrow(d,(1210,290),(1310,290))
    draw_rtl(d,(900,1060),"افزونه SNMP اجرا نمی‌کند؛ انتخاب SolarWinds به مأموریت ذخیره‌شده پیوند پایدار ندارد.",20,"#7A4A2B")
    im.save(TMP/"architecture.png")
    # Use case
    im=Image.new("RGB",(1800,1150),"white"); d=ImageDraw.Draw(im)
    draw_rtl(d,(900,65),"موارد کاربرد سامانهٔ رهیار",38,ACCENT,True)
    d.rounded_rectangle((500,150,1450,1040),radius=24,outline="#758CA3",width=4,fill="#FBFCFD")
    draw_rtl(d,(975,180),"سامانهٔ رهیار",28,ACCENT,True)
    actor_x=230
    draw_rtl(d,(actor_x,460),"کاربر مجاز",30,INK,True)
    d.ellipse((actor_x-28,260,actor_x+28,316),outline=INK,width=5)
    d.line((actor_x,316,actor_x,420),fill=INK,width=5); d.line((actor_x-55,350,actor_x+55,350),fill=INK,width=5)
    d.line((actor_x,420,actor_x-45,485),fill=INK,width=5); d.line((actor_x,420,actor_x+45,485),fill=INK,width=5)
    actor2_x=230
    draw_rtl(d,(actor2_x,900),"مدیر دارای مجوز",27,INK,True)
    d.ellipse((actor2_x-28,700,actor2_x+28,756),outline=INK,width=5)
    d.line((actor2_x,756,actor2_x,845),fill=INK,width=5); d.line((actor2_x-55,790,actor2_x+55,790),fill=INK,width=5)
    d.line((actor2_x,845,actor2_x-45,910),fill=INK,width=5); d.line((actor2_x,845,actor2_x+45,910),fill=INK,width=5)
    uses=[("جست‌وجو و مشاهدهٔ فهرست",300), ("مشاهدهٔ نقشه و جزئیات",430), ("ثبت رخداد و فعالیت",560), ("مرور گزارش تردد و سولار",690), ("خواندن محلی وضعیت SolarWinds",820), ("انتقال فیلد مأموریت به CRM",950)]
    for label,y in uses:
        d.ellipse((800,y-42,1300,y+42),fill="#F2F6FA",outline="#507396",width=3)
        draw_rtl(d,(1050,y),label,25,INK,False)
        arrow(d,(290,400),(800,y),color="#607D99",width=3)
    arrow(d,(290,820),(800,560),color="#758CA3",width=3)
    im.save(TMP/"usecase.png")
    # Data model
    im=Image.new("RGB",(1800,1200),"white"); d=ImageDraw.Draw(im)
    draw_rtl(d,(900,65),"مدل مفهومی داده‌های عملیاتی رهیار",38,ACCENT,True)
    box(d,(680,160,1120,340),"Organization","مرز دادهٔ سازمان",fill="#EEF5EE",size=29)
    box(d,(70,500,500,750),"RahcomSystem","کد، نام، استان، مختصات",fill="#EAF2FA",size=28)
    box(d,(680,500,1150,750),"RahcomActivity","فعالیت و snapshot سامانه",fill="#EAF2FA",size=28)
    box(d,(1320,150,1730,350),"RahcomSolarSnapshot","گزارش سولار واردشده",fill="#FFF4E7",size=24)
    box(d,(1320,450,1730,650),"RahcomTrafficSnapshot","گزارش تردد واردشده",fill="#FFF4E7",size=24)
    box(d,(1320,800,1730,1000),"RahcomImportedTicket","تیکت واردشده؛ کد سامانه متنی",fill="#F5F0FA",size=23)
    arrow(d,(760,340),(420,500)); arrow(d,(900,340),(900,500)); arrow(d,(1120,250),(1320,250)); arrow(d,(1120,300),(1320,520)); arrow(d,(1120,320),(1320,850))
    arrow(d,(500,625),(680,625)); draw_rtl(d,(590,590),"اختیاری",18,"#526273")
    draw_rtl(d,(900,1160),"رابطهٔ فعالیت با سامانه اختیاری است؛ تیکت واردشده با systemCode متنی نگهداری می‌شود.",21,"#526273")
    im.save(TMP/"data-model.png")
    # Extension workflow
    im=Image.new("RGB",(1800,800),"white"); d=ImageDraw.Draw(im)
    draw_rtl(d,(900,55),"گردش داده در افزونهٔ رهیار",38,ACCENT,True)
    box(d,(80,270,430,500),"صفحهٔ SolarWinds","فهرست قابل‌مشاهده",fill="#FFF4E7",size=26)
    box(d,(520,270,900,500),"اسکریپت محتوا","خواندن DOM و شناسهٔ node",fill="#F5F0FA",size=25)
    box(d,(1000,270,1330,500),"پنجرهٔ افزونه","گروه‌بندی Down / Unreachable",fill="#F5F0FA",size=24)
    box(d,(1420,270,1730,500),"نشست مرورگر","نگهداری موقت انتخاب",fill="#F5F0FA",size=24)
    arrow(d,(430,385),(520,385)); arrow(d,(900,385),(1000,385)); arrow(d,(1330,385),(1420,385))
    draw_rtl(d,(900,650),"این جریان به API رهیار یا ذخیرهٔ مأموریت متصل نیست.",26,"#7A4A2B",True)
    im.save(TMP/"extension-flow.png")
    # Mission transfer, kept distinct from SolarWinds selection.
    im=Image.new("RGB",(1800,780),"white"); d=ImageDraw.Draw(im)
    draw_rtl(d,(900,55),"انتقال فیلدهای مأموریت به فرم CRM",38,ACCENT,True)
    box(d,(80,270,500,500),"رهیار","درخواست انتقال فیلدهای پشتیبانی‌شده",fill="#EAF2FA",size=26)
    box(d,(690,270,1120,500),"افزونهٔ Chrome","بررسی فرم و پرکردن خانه‌های خالی",fill="#F5F0FA",size=25)
    box(d,(1300,270,1720,500),"پورتال CRM","بازبینی و ذخیره توسط کاربر",fill="#EEF5EE",size=26)
    arrow(d,(500,385),(690,385)); arrow(d,(1120,385),(1300,385))
    draw_rtl(d,(900,650),"ذخیره در CRM را خود کاربر انجام می‌دهد؛ انتخاب SolarWinds به این جریان پیوند نشده است.",24,"#7A4A2B")
    im.save(TMP/"mission-flow.png")


def clean_and_section(doc):
    body=doc._element.body
    sect_breaks=[]
    for child in list(body):
        if child.tag == qn("w:p"):
            ppr=child.find(qn("w:pPr"))
            sec=ppr.find(qn("w:sectPr")) if ppr is not None else None
            if sec is not None:
                sect_breaks.append(deepcopy(sec))
        if child.tag != qn("w:sectPr"):
            body.remove(child)
    if len(sect_breaks)!=4:
        raise RuntimeError("Expected four chapter/front-matter section breaks, got %d"%len(sect_breaks))
    return sect_breaks


def break_section(doc, secpr):
    p=doc.add_paragraph()
    p.paragraph_format.space_after=Pt(0)
    ppr=p._p.get_or_add_pPr()
    ppr.append(deepcopy(secpr))


def set_heading(p, text, level):
    style="Heading %d"%level
    p.style=style
    p.clear()
    p.alignment=WD_ALIGN_PARAGRAPH.RIGHT if level>1 else WD_ALIGN_PARAGRAPH.LEFT
    p.paragraph_format.keep_with_next=True
    p.paragraph_format.keep_together=True
    p.paragraph_format.line_spacing=1.0
    p.paragraph_format.space_before=Pt(6 if level>1 else 72)
    p.paragraph_format.space_after=Pt(12 if level==1 else 8)
    p.paragraph_format.first_line_indent=Inches(0)
    r=p.add_run(text)
    r.bold=True
    r.font.name="Vazirmatn"; r.font.size=Pt(18 if level==1 else 16 if level==2 else 14)
    r.font.color.rgb=RGBColor.from_string(ACCENT)
    set_font(r,"Vazirmatn",18 if level==1 else 16 if level==2 else 14)
    r._element.get_or_add_rPr().append(OxmlElement("w:rtl"))
    set_rtl_paragraph(p,font="Vazirmatn",size=18 if level==1 else 16 if level==2 else 14)
    return p


def add_contents(doc, breaks, figs, tables):
    # Clean front matter and build a new cover.
    p=doc.add_paragraph(); qtext(p,"بسمه تعالی",style="Normal",size=14,bold=True,align=WD_ALIGN_PARAGRAPH.CENTER,before=8,after=32,first=0,color=ACCENT)
    for text, size, bold in [
        ("دانشگاه علمی‌کاربردی امام صادق اصفهان",18,True),
        ("(جامعهٔ اسلامی کارگران)",15,True),
        ("گزارش پروژهٔ کارشناسی مهندسی کامپیوتر ـ گرایش شبکه",14,False),
        ("عنوان پروژه",14,False),
        ("طراحی و پیاده‌سازی سامانهٔ رهیار برای پایش و مدیریت عملیاتی تجهیزات سامانه‌های ثبت تخلف",20,True),
        ("استاد راهنما: مینا رهبری",15,True),
        ("نگارنده: حسین مهزادی‌منش",15,True),
        ("شمارهٔ دانشجویی: ................................................",13,False),
        ("نیمسال / ماه و سال تحویل: ................................................",13,False),
    ]:
        p=doc.add_paragraph(); qtext(p,text,style="Normal",size=size,bold=bold,align=WD_ALIGN_PARAGRAPH.CENTER,before=10,after=10,first=0,color=ACCENT if bold else INK)
    doc.add_page_break()
    hp=doc.add_paragraph(style="Title"); qtext(hp,"سپاسگزاری",style="Title",size=18,bold=True,align=WD_ALIGN_PARAGRAPH.RIGHT,before=0,after=18,first=0,color=ACCENT)
    add_p(doc,"از راهنمایی‌های استاد محترم، سرکار خانم مینا رهبری، در مسیر تعریف و تدوین این پروژه سپاسگزارم. همچنین از همکارانی که با ارائهٔ بازخورد و توضیح دربارهٔ نیازهای عملیاتی سامانه به شناخت مسئله کمک کردند قدردانی می‌کنم.",size=14,first=0.38)
    doc.add_page_break()
    hp=doc.add_paragraph(style="Title"); qtext(hp,"چکیده",style="Title",size=18,bold=True,align=WD_ALIGN_PARAGRAPH.RIGHT,before=0,after=18,first=0,color=ACCENT)
    md=SOURCE.read_text(encoding="utf-8")
    m=re.search(r"## چکیدهٔ فارسی ـ پیش‌نویس\s*\n\n(.*?)(?=\n\*\*واژگان کلیدی:)",md,re.S)
    if not m: raise RuntimeError("Persian abstract not found")
    add_p(doc,m.group(1).strip(),size=14,first=0.38)
    add_p(doc,"واژگان کلیدی: پایش تجهیزات، سامانهٔ ثبت تخلف، رهیار، SolarWinds، نقشهٔ جغرافیایی، SNMP",size=12,bold=True,align=WD_ALIGN_PARAGRAPH.RIGHT,first=0,after=0)
    doc.add_page_break()
    hp=doc.add_paragraph(style="Title"); qtext(hp,"فهرست مطالب",style="Title",size=16,bold=True,align=WD_ALIGN_PARAGRAPH.CENTER,before=8,after=12,first=0,color=ACCENT)
    toc=doc.add_paragraph(); toc.alignment=WD_ALIGN_PARAGRAPH.RIGHT
    add_field(toc,'TOC \\o "1-2" \\h \\z \\u')
    doc.add_page_break()
    add_list_field(doc,"فهرست جدول‌ها",tables)
    add_list_field(doc,"فهرست شکل‌ها",figs)
    # First break marks end of front matter and establishes chapter 1 page numbering.
    break_section(doc,breaks[0])


def insert_markdown(doc, md, breaks):
    lines=md.splitlines()
    chapter_count=0
    figs={
      "fig_arch":("architecture.png","شکل ۲ـ۱","معماری اجزای رهیار و سامانه‌های بیرونی","fig_arch"),
      "fig_usecase":("usecase.png","شکل ۲ـ۲","موارد کاربرد مرتبط با سامانهٔ رهیار","fig_usecase"),
      "fig_model":("data-model.png","شکل ۲ـ۳","مدل مفهومی داده‌های عملیاتی","fig_model"),
      "fig_extension":("extension-flow.png","شکل ۳ـ۱","گردش دادهٔ قابل‌مشاهده در افزونهٔ رهیار","fig_extension"),
      "fig_mission":("mission-flow.png","شکل ۳ـ۲","گردش انتقال فیلدهای مأموریت به CRM","fig_mission"),
    }
    # Existing Markdown architecture block is replaced with a rendered diagram.
    i=0; in_code=False; pending=[]; bookmark_id=1
    table_defs=[
      (["شناسه","سناریو","معیار پذیرش/وضعیت کد"],[
        ("۱","جست‌وجوی سامانه با کد معتبر","قابلیت در رابط و API بررسی کد؛ اجرای دستی در این گزارش انجام نشده است."),
        ("۲","بازکردن جزئیات سامانه","مدل و صفحهٔ جزئیات در سورس وجود دارد؛ نیازمند ثبت شاهد اجرایی."),
        ("۳","نمایش مختصات روی نقشه","رابط نقشه و مختصات در schema دیده شد؛ صحت دادهٔ نمایشی باید دستی بررسی شود."),
        ("۴","درخواست خارج از محدودهٔ مجاز","کنترل دسترسی در API پیاده‌سازی شده؛ آزمون دسترسی زنده در این گزارش اجرا نشده است."),
        ("۵","بارگذاری و مشاهدهٔ دادهٔ تردد/سولار","مدل‌های snapshot موجودند؛ اجرای بارگذاری و نتیجهٔ آن ثبت نشده است."),
        ("۶","خواندن Down/Unreachable از SolarWinds","DOM صفحه و popup افزونه بررسی کد شده؛ نیازمند آزمون با صفحهٔ مجاز."),
        ("۷","ذخیرهٔ انتخاب در نشست مرورگر","استفاده از chrome.storage.session در کد دیده شد؛ آزمون اجرایی ثبت نشده است."),
        ("۸","انتقال فیلد مأموریت به CRM","نگاشت فیلدهای پشتیبانی‌شده در کد وجود دارد؛ بازبینی و ذخیره با کاربر انجام می‌شود."),
        ("۹","پیوند انتخاب SolarWinds به مأموریت ذخیره‌شده","در کد بررسی‌شده وجود ندارد؛ نیاز توسعه‌ای."),
      ]),
    ]
    in_eval=False
    in_cover_meta=False
    in_abstract=False
    in_references=False
    refs_done=False
    eval_table_written=False
    data_table_written=False
    list_kind=None
    list_num_id=None
    list_counter=0
    while i<len(lines):
        line=lines[i].strip()
        i+=1
        if not line or line.startswith("> ") or line.startswith("```text") or line.startswith("``` "):
            if line.startswith("```text"):
                in_code=True
                if chapter_count==2:
                    file,label,cap,bm=figs["fig_arch"]
                    add_figure(doc,TMP/file,label,cap,bm,21,5.8)
                continue
            if line.startswith("```"): in_code=not in_code
            continue
        is_number_item=bool(re.match(r"^\d+\.\s",line))
        is_bullet_item=line.startswith("- ")
        if not is_number_item and not is_bullet_item:
            list_kind=None
            list_num_id=None
        if in_code:
            if line.startswith("```"): in_code=False
            continue
        if not line.startswith("|") and hasattr(doc,"_md_table_rows") and doc._md_table_rows:
            add_caption(doc,"جدول ۲ـ۱","موجودیت‌های دادهٔ اصلی در دامنهٔ گزارش","tbl_data",41)
            add_table(doc,doc._md_table_rows,[2200,3300,3300],font_size=10)
            data_table_written=True
            delattr(doc,"_md_table_rows")
        if line=="## مشخصات جلد":
            in_cover_meta=True
            continue
        if line.startswith("## چکیدهٔ فارسی"):
            in_cover_meta=False
            in_abstract=True
            continue
        if in_abstract:
            if line.startswith("## فصل اول"):
                in_abstract=False
            else:
                continue
        if in_cover_meta:
            continue
        if line.startswith("# پیش‌نویس") or line.startswith("**واژگان کلیدی:**"):
            continue
        if line.startswith("## فصل اول") or line.startswith("## فصل دوم") or line.startswith("## فصل سوم") or line.startswith("## فصل چهارم"):
            chapter_count+=1
            if chapter_count>1:
                break_section(doc,breaks[chapter_count-1])
            name=line[3:].strip()
            set_heading(doc.add_paragraph(),name,1)
            continue
        if line.startswith("### "):
            if line.startswith("### ۴ـ۲ "):
                set_heading(doc.add_paragraph(),format_heading_number(line[4:].strip()),2)
                in_eval=True
                continue
            if line.startswith("### ۲ـ۵ "):
                file,label,cap,bm=figs["fig_usecase"]
                add_figure(doc,TMP/file,label,cap,bm,22,5.8)
            if line.startswith("### ۲ـ۶ ") and data_table_written is True:
                file,label,cap,bm=figs["fig_model"]
                add_figure(doc,TMP/file,label,cap,bm,23,5.8)
            set_heading(doc.add_paragraph(),format_heading_number(line[4:].strip()),2)
            continue
        if line.startswith("## منابع پیشنهادی"):
            set_heading(doc.add_paragraph(),"منابع و مراجع",2)
            in_references=True
            continue
        if line.startswith("## پیوست"):
            in_references=False
            set_heading(doc.add_paragraph(),"پیوست الف ـ مبنای بررسی و محدودیت شواهد",2)
            add_p(doc,"گزارش بر پایهٔ بررسی ایستای کد و مستندات موجود در مخزن تدوین شده است. نمودارهای معماری، موارد کاربرد و مدل داده، نمایش مفهومی از ساختار بررسی‌شده‌اند. در زمان تدوین، اجرای زندهٔ محیط سازمانی و آزمون انتها‌به‌انتها انجام نشده و تصویر واقعی رابط کاربری در این گزارش درج نشده است؛ بنابراین سناریوهای اجرایی به‌عنوان موفق گزارش نمی‌شوند.",size=12.5,first=0.38)
            break
        if in_references:
            if not refs_done and re.match(r"^\d+\.\s",line):
                refs=[
                  "Case, J., Fedor, M., Schoffstall, M., Davin, J. An Architecture for Describing Simple Network Management Protocol (SNMP) Management Frameworks. RFC 3411, IETF, 2002.",
                  "سورس‌کد سامانهٔ رهیار، مخازن rahyar-front و rahyar-back؛ فایل‌های رابط Rahcom، API، schema داده و افزونهٔ Chrome بررسی‌شده برای این گزارش.",
                  "دانشگاه آزاد اسلامی واحد اصفهان (خوراسگان). راهنمای نگارش پروژه‌های کارشناسی، فایل راهنمای ارائه‌شده از سوی دانشجو.",
                  "فایل Word نمونهٔ پروژهٔ کارشناسی، ارائه‌شده از سوی دانشجو؛ مبنای ساختار جلد، صفحات آغازین و فصل‌بندی.",
                  "مستندات رسمی فناوری‌های معرفی‌شده در گزارش: Next.js، NestJS، Prisma ORM، PostgreSQL، Leaflet و OpenStreetMap.",
                ]
                for ref_index,rtext in enumerate(refs,1):
                    marker=str(ref_index).translate(str.maketrans("0123456789","\u06f0\u06f1\u06f2\u06f3\u06f4\u06f5\u06f6\u06f7\u06f8\u06f9"))
                    add_p(doc,marker+". "+rtext,size=11.5,first=0,after=6)
                refs_done=True
            continue
        if line.startswith("## "):
            set_heading(doc.add_paragraph(),line[3:].strip(),2)
            continue
        if line.startswith("**[جای تصویر") or line.startswith("[جای تصویر"):
            raw=line.strip("*")
            if "popup افزونه" in raw:
                file,label,cap,bm=figs["fig_extension"]
                add_figure(doc,TMP/file,label,cap,bm,24,5.8)
            elif "فرم CRM" in raw:
                file,label,cap,bm=figs["fig_mission"]
                add_figure(doc,TMP/file,label,cap,bm,25,5.8)
            continue
        if line.startswith("|---"):
            continue
        if line.startswith("|"):
            cells=[c.strip() for c in line.strip("|").split("|")]
            if in_eval:
                if not eval_table_written and ("شناسه" in line or "نتیجهٔ مشاهده‌شده" in line):
                    add_caption(doc,"جدول ۴ـ۱","سناریوهای ارزیابی و وضعیت شواهد","tbl_eval",40)
                    rows=[table_defs[0][0]]+[list(row) for row in table_defs[0][1]]
                    add_table(doc,rows,[1500,2900,4400],header=True,font_size=9.4)
                    eval_table_written=True
                continue
            else:
                if not hasattr(doc,"_md_table_rows"):
                    doc._md_table_rows=[]
                doc._md_table_rows.append(cells)
            continue
        if line.startswith("**کاربر") or line.startswith("**مدیر") or line.startswith("**کاربر دارای"):
            add_p(doc,line,size=14,first=0,after=4)
            continue
        if line.startswith("- "):
            content=line[2:]
            add_p(doc,"\u2022 "+content,size=13,first=0,after=3,align=WD_ALIGN_PARAGRAPH.RIGHT)
            continue
        if re.match(r"^\d+\.\s",line):
            if list_kind!="decimal":
                list_counter=0
                list_kind="decimal"
            list_counter+=1
            marker=str(list_counter).translate(str.maketrans("0123456789","\u06f0\u06f1\u06f2\u06f3\u06f4\u06f5\u06f6\u06f7\u06f8\u06f9"))
            content=re.sub(r"^\d+\.\s*","",line)
            add_p(doc,marker+". "+content,size=13,first=0,after=3,align=WD_ALIGN_PARAGRAPH.RIGHT)
            continue
        if line.startswith("**محدودیت") or line.startswith("**واژگان کلیدی"):
            add_p(doc,line.replace("**", ""),size=12,bold=True,align=WD_ALIGN_PARAGRAPH.RIGHT,first=0)
            continue
        if line.startswith("## "):
            continue
        if line.startswith("|-"):
            continue
        if line.startswith("| "):
            continue
        if line.startswith("```text"):
            continue
        if line.startswith("- تصویرهای واقعی") or line.startswith("- نمودار Use Case") or line.startswith("- نتایج اجرای سناریوها") or line.startswith("- فایل ZIP سورس") or line.startswith("- چکیدهٔ انگلیسی"):
            continue
        if line.startswith("این جدول نتیجهٔ آزمون"):
            add_p(doc,"این جدول گزارش آزمون اجرایی نیست؛ وضعیت‌های بیان‌شده بر پایهٔ بررسی کد هستند. آزمون‌های دستی با حساب و دادهٔ مجاز و ثبت تصویرهای بی‌نام‌شده برای تحویل نهایی استاد باقی می‌مانند.",size=12,bold=True,first=0,after=8,color="7A4A2B")
            continue
        add_p(doc,line,size=13.5,first=0.38,after=6)
    if hasattr(doc,"_md_table_rows") and doc._md_table_rows:
        add_caption(doc,"جدول ۲ـ۱","موجودیت‌های دادهٔ اصلی در دامنهٔ گزارش","tbl_data",41)
        add_table(doc,doc._md_table_rows,[2200,3300,3300],font_size=10)
        data_table_written=True
    if chapter_count!=4:
        raise RuntimeError("Expected four chapters parsed, got %d"%chapter_count)


def refine_styles(doc):
    set_rtl_styles(doc,font="Vazirmatn")
    for name in ("Normal","متن اصلی","چکیده","Caption","Heading 1","Heading 2","Heading 3","toc 1","toc 2","toc 3","table of figures"):
        if name not in doc.styles: continue
        s=doc.styles[name]
        s.font.name="Vazirmatn"
        if name in ("Normal","متن اصلی","چکیده"): s.font.size=Pt(14)
        if name=="Caption": s.font.size=Pt(11)
        if name.startswith("Heading"):
            s.font.color.rgb=RGBColor.from_string(ACCENT)
            ppr=s._element.get_or_add_pPr()
            numpr=ppr.find(qn("w:numPr"))
            if numpr is not None: ppr.remove(numpr)
    # Prevent widows and keep chapter headings with the first paragraph.
    for sname in ("Normal","متن اصلی","چکیده"):
        if sname in doc.styles:
            doc.styles[sname].paragraph_format.widow_control=True


def remove_orphan_media(path):
    temp=path.with_suffix(".clean.tmp")
    with zipfile.ZipFile(path,"r") as zin, zipfile.ZipFile(temp,"w",zipfile.ZIP_DEFLATED) as zout:
        document=zin.read("word/document.xml")
        import xml.etree.ElementTree as ET
        ns={"r":"http://schemas.openxmlformats.org/officeDocument/2006/relationships","rel":"http://schemas.openxmlformats.org/package/2006/relationships"}
        root=ET.fromstring(document)
        used=set()
        for el in root.iter():
            for attr in ("{%s}embed"%ns["r"],"{%s}link"%ns["r"]):
                if attr in el.attrib: used.add(el.attrib[attr])
        rel_name="word/_rels/document.xml.rels"
        relroot=ET.fromstring(zin.read(rel_name))
        drop_targets=set()
        for rel in list(relroot):
            if rel.attrib.get("Id") not in used and rel.attrib.get("Type","").endswith("/image"):
                drop_targets.add("word/"+rel.attrib.get("Target", "").replace("..\\","").replace("../",""))
                relroot.remove(rel)
        relbytes=ET.tostring(relroot,encoding="utf-8",xml_declaration=True)
        for item in zin.infolist():
            if item.filename in drop_targets: continue
            data=relbytes if item.filename==rel_name else zin.read(item.filename)
            zout.writestr(item,data)
    temp.replace(path)


def main():
    TMP.mkdir(parents=True,exist_ok=True)
    diagrams()
    source_hash=hashlib.sha256(TEMPLATE.read_bytes()).hexdigest()
    shutil.copy2(TEMPLATE,FINAL)
    doc=Document(str(FINAL))
    breaks=clean_and_section(doc)
    refine_styles(doc)
    figs=[("شکل ۲ـ۱. معماری اجزای رهیار و سامانه‌های بیرونی","fig_arch"),
          ("شکل ۲ـ۲. موارد کاربرد مرتبط با رهیار","fig_usecase"),
          ("شکل ۲ـ۳. مدل مفهومی داده‌های عملیاتی","fig_model"),
          ("شکل ۳ـ۱. گردش داده در افزونهٔ رهیار","fig_extension"),
          ("شکل ۳ـ۲. انتقال فیلدهای مأموریت به CRM","fig_mission")]
    tables=[("جدول ۲ـ۱. موجودیت‌های دادهٔ اصلی در دامنهٔ گزارش","tbl_data"),
            ("جدول ۴ـ۱. سناریوهای ارزیابی و وضعیت شواهد","tbl_eval")]
    add_contents(doc,breaks,figs,tables)
    md=SOURCE.read_text(encoding="utf-8")
    insert_markdown(doc,md,breaks)
    doc.core_properties.title="طراحی و پیاده‌سازی سامانهٔ رهیار برای پایش و مدیریت عملیاتی تجهیزات سامانه‌های ثبت تخلف"
    doc.core_properties.author="حسین مهزادی‌منش"
    doc.core_properties.subject="گزارش پروژهٔ کارشناسی مهندسی کامپیوتر، گرایش شبکه"
    doc.core_properties.keywords="رهیار، پایش تجهیزات، SolarWinds، SNMP، سامانهٔ ثبت تخلف"
    doc.save(str(FINAL))
    remove_orphan_media(FINAL)
    meta={"template_sha256":source_hash,"output":str(FINAL),"source":str(SOURCE),"figures":5}
    (TMP/"build-manifest.json").write_text(json.dumps(meta,ensure_ascii=False,indent=2),encoding="utf-8")
    print(json.dumps(meta,ensure_ascii=False))

if __name__=="__main__": main()
