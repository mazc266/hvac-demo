from openpyxl import load_workbook
from pypdf import PdfReader
from decimal import Decimal,ROUND_HALF_UP
def clean(value):return ''.join(str(value).split())
for mode in ['priced','plain']:
    sheet=load_workbook(mode+'.xlsx',data_only=True).active
    formulas=load_workbook(mode+'.xlsx').active
    pages=PdfReader(mode+'.pdf').pages
    text=''.join(clean(p.extract_text()) for p in pages)
    items=[]
    for row in sheet.rows:
        for cell in row:
            if cell.value is not None:
                items.append(f'{cell.value:.2f}' if cell.column>=13 and cell.data_type=='n' else clean(cell.value))
    rows=[r for r in sheet.rows if r[1].data_type=='n' and r[1].value]
    assert len(rows)==30
    if mode=='priced':
        total=Decimal(0)
        for r in rows:
            qty,price,amount=r[7].value,r[12].value,r[13].value
            expected=(Decimal(str(price))*qty).quantize(Decimal('.01'),rounding=ROUND_HALF_UP)
            assert expected==Decimal(str(amount))
            assert formulas[r[13].coordinate].data_type=='f'
            total+=expected
        assert total==Decimal(str(sheet.cell(sheet.max_row,14).value))
        assert formulas.cell(sheet.max_row,14).data_type=='f'
        print('total',total)
    else:
        assert sheet.max_column==12
        for value in ['单价','合价','总价','1567.23','3134.46']:
            assert value not in text and value not in ''.join(items)
    print(mode,len(items),len(pages),text[-75:])
    assert ''.join(items)==text,[i for i in items if i not in text][:10]
