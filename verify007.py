from openpyxl import load_workbook
from pypdf import PdfReader
book=load_workbook('DEV007-test.xlsx')
pdf=PdfReader('DEV007-test.pdf')
def clean(s):return ''.join(s.split())
text=clean(''.join(p.extract_text() for p in pdf.pages))
items=[clean(str(c.value)) for row in book.active for c in row if c.value is not None]
print(len(pdf.pages),len(items),len(text),text[:70])
for p in pdf.pages:print(clean(p.extract_text())[:40],clean(p.extract_text())[-40:])
diff=[s for s in items if s not in text]
print(len(diff),diff[:5])
assert not diff and len(items)>250
assert ''.join(items)==text, 'Excel 与 PDF 文本顺序或重复次数不一致'
assert '二次侧设备' in pdf.pages[1].extract_text()
assert '单价' not in text and '总价' not in text
