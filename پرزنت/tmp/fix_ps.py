from pathlib import Path
p=Path(r'C:\projects\rahyar\rahyar-front\پرزنت\tmp\update_powerpoint.ps1')
s=p.read_text(encoding='utf-8-sig')
s=s.replace("'معرفی محصول'='تمرین کلاسی';","'معرفی محصول | اصول و فنون مذاکره'='تمرین کلاسی | اصول و فنون مذاکره';")
p.write_text(s,encoding='utf-8')
