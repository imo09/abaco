import random, datetime
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.formatting.rule import CellIsRule, ColorScaleRule, DataBarRule
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.worksheet.table import Table, TableStyleInfo
from openpyxl.chart import BarChart, LineChart, Reference
from openpyxl.comments import Comment
from openpyxl.workbook.defined_name import DefinedName
random.seed(7)
F='Arial'; NUM='#,##0.00;-#,##0.00;"-"'
hdr=Font(name=F,bold=True,color='FFFFFF'); fill=PatternFill('solid',fgColor='2F4858')
base=Font(name=F)
reparti=['Casa','Giardino','Cucina','Ufficio','Sport','Viaggio']
citta=['Roma','Milano','Parma','Torino','Bari','Napoli','Verona','Genova']
def head(ws,cols,row=1):
    for i,c in enumerate(cols,1):
        x=ws.cell(row,i,c); x.font=hdr; x.fill=fill; x.alignment=Alignment(horizontal='center')

# ---------- FILE 1: ricco ----------
wb=Workbook(); ws=wb.active; ws.title='Parametri'
ws['A1']='Parametri di calcolo'; ws['A1'].font=Font(name=F,bold=True,size=14); ws.merge_cells('A1:C1')
for r,(k,v,fmt) in enumerate([('Aliquota IVA',0.22,'0.00%'),('Sconto fedeltà',0.05,'0.00%'),('Obiettivo mensile',45000,NUM)],3):
    ws.cell(r,1,k).font=base; c=ws.cell(r,2,v); c.font=Font(name=F,color='0000FF'); c.number_format=fmt
ws['A7']='Legenda: celle blu = valori da modificare. Dati di esempio inventati.'; ws['A7'].font=Font(name=F,italic=True)
ws.column_dimensions['A'].width=26; ws.column_dimensions['B'].width=16
wb.defined_names['IVA']=DefinedName('IVA',attr_text="Parametri!$B$3")
wb.defined_names['Sconto']=DefinedName('Sconto',attr_text="Parametri!$B$4")
wb.defined_names['Obiettivo']=DefinedName('Obiettivo',attr_text="Parametri!$B$5")

mov=wb.create_sheet('Movimenti')
cols=['Data','Città','Reparto','Stato','Quantità','Prezzo unitario','Imponibile','Scontato','IVA','Totale']
head(mov,cols); N=3000
d0=datetime.date(2026,1,1)
for r in range(2,N+2):
    mov.cell(r,1,d0+datetime.timedelta(days=random.randint(0,364))).number_format='DD/MM/YYYY'
    mov.cell(r,2,random.choice(citta)); mov.cell(r,3,random.choice(reparti))
    mov.cell(r,4,random.choice(['Pagato','Pagato','Pagato','In attesa','Annullato']))
    mov.cell(r,5,random.randint(1,40)); mov.cell(r,6,round(random.uniform(4,320),2))
    mov.cell(r,7,f'=E{r}*F{r}'); mov.cell(r,8,f'=G{r}*(1-Sconto)')
    mov.cell(r,9,f'=H{r}*IVA'); mov.cell(r,10,f'=IF(D{r}="Annullato",0,H{r}+I{r})')
    for c in range(5,11): mov.cell(r,c).number_format=NUM
for row in mov.iter_rows(min_row=2,max_row=N+1):
    for c in row: c.font=base
mov.freeze_panes='A2'
for col,w in zip('ABCDEFGHIJ',[12,12,12,12,11,16,14,14,12,14]): mov.column_dimensions[col].width=w
t=Table(displayName='TabMovimenti',ref=f'A1:J{N+1}'); t.tableStyleInfo=TableStyleInfo(name='TableStyleMedium2',showRowStripes=True); mov.add_table(t)
dv=DataValidation(type='list',formula1='"Pagato,In attesa,Annullato"',allow_blank=False); mov.add_data_validation(dv); dv.add(f'D2:D{N+1}')
mov.conditional_formatting.add(f'D2:D{N+1}',CellIsRule(operator='equal',formula=['"Annullato"'],font=Font(color='9C0006'),fill=PatternFill('solid',bgColor='FFC7CE')))
mov.conditional_formatting.add(f'D2:D{N+1}',CellIsRule(operator='equal',formula=['"In attesa"'],fill=PatternFill('solid',bgColor='FFEB9C')))
mov.conditional_formatting.add(f'J2:J{N+1}',DataBarRule(start_type='min',end_type='max',color='63BE7B'))
mov['J1'].comment=Comment('Totale = scontato + IVA; zero se annullato','Autore')

rie=wb.create_sheet('Riepilogo')
rie['A1']='Riepilogo per mese e reparto'; rie['A1'].font=Font(name=F,bold=True,size=14); rie.merge_cells('A1:I1')
mesi=['Gen','Feb','Mar','Apr','Mag','Giu','Lug','Ago','Set','Ott','Nov','Dic']
head(rie,['Mese']+reparti+['Totale','Vs obiettivo'],3)
thin=Side(style='thin',color='BBBBBB')
for i,m in enumerate(mesi,1):
    r=3+i; rie.cell(r,1,m).font=base
    for j,rep in enumerate(reparti,2):
        c=rie.cell(r,j,f'=SUMPRODUCT((MONTH(Movimenti!$A$2:$A${N+1})={i})*(Movimenti!$C$2:$C${N+1}="{rep}")*Movimenti!$J$2:$J${N+1})')
        c.number_format=NUM; c.font=base; c.border=Border(bottom=thin)
    c=rie.cell(r,8,f'=SUM(B{r}:G{r})'); c.number_format=NUM; c.font=Font(name=F,bold=True)
    c=rie.cell(r,9,f'=IF(Obiettivo=0,0,H{r}/Obiettivo-1)'); c.number_format='0.00%;-0.00%;"-"'; c.font=base
rie.cell(16,1,'Totale').font=Font(name=F,bold=True)
for j in range(2,9):
    L=rie.cell(3,j).column_letter; c=rie.cell(16,j,f'=SUM({L}4:{L}15)'); c.number_format=NUM; c.font=Font(name=F,bold=True); c.border=Border(top=Side(style='medium'))
rie.conditional_formatting.add('B4:G15',ColorScaleRule(start_type='min',start_color='FFFFFF',end_type='max',end_color='7FB7A3'))
rie.conditional_formatting.add('I4:I15',CellIsRule(operator='lessThan',formula=['0'],font=Font(color='B4544A')))
rie.column_dimensions['A'].width=10
for col in 'BCDEFGHI': rie.column_dimensions[col].width=14
ch=BarChart(); ch.type='col'; ch.grouping='stacked'; ch.overlap=100; ch.title='Vendite per reparto'; ch.roundedCorners=False
ch.add_data(Reference(rie,min_col=2,max_col=7,min_row=3,max_row=15),titles_from_data=True); ch.set_categories(Reference(rie,min_col=1,min_row=4,max_row=15))
ch.legend.overlay=False; ch.title.overlay=False; ch.x_axis.delete=False; ch.y_axis.delete=False; ch.height=9; ch.width=22
rie.add_chart(ch,'A19')
lc=LineChart(); lc.title='Totale mensile'; lc.roundedCorners=False
lc.add_data(Reference(rie,min_col=8,min_row=3,max_row=15),titles_from_data=True); lc.set_categories(Reference(rie,min_col=1,min_row=4,max_row=15))
lc.legend.overlay=False; lc.title.overlay=False; lc.x_axis.delete=False; lc.y_axis.delete=False; lc.height=9; lc.width=22
rie.add_chart(lc,'A39')
wb.save('../file/prova-1-ricco.xlsx')

# ---------- FILE 2: pesante ----------
wb=Workbook(write_only=False); ws=wb.active; ws.title='Dati'
cols=['ID','Data','Città','Reparto','Quantità','Prezzo','Importo','Costo','Margine','Margine %','Canale','Note']
head(ws,cols); N=60000
for r in range(2,N+2):
    ws.append([r-1,d0+datetime.timedelta(days=random.randint(0,729)),random.choice(citta),random.choice(reparti),random.randint(1,60),round(random.uniform(2,500),2),
               f'=E{r}*F{r}',round(random.uniform(1,300),2),f'=G{r}-E{r}*H{r}',f'=IF(G{r}=0,0,I{r}/G{r})',random.choice(['Negozio','Online','Telefono']),''])
for r in range(2,N+2):
    ws.cell(r,2).number_format='DD/MM/YYYY'
    for c in (6,7,8,9): ws.cell(r,c).number_format=NUM
    ws.cell(r,10).number_format='0.00%;-0.00%;"-"'
ws.freeze_panes='A2'; ws.auto_filter.ref=f'A1:L{N+1}'
s=wb.create_sheet('Sintesi'); head(s,['Città','Importo','Margine','Margine %','Righe'])
for i,c in enumerate(citta,2):
    s.cell(i,1,c); s.cell(i,2,f'=SUMIFS(Dati!$G$2:$G${N+1},Dati!$C$2:$C${N+1},A{i})').number_format=NUM
    s.cell(i,3,f'=SUMIFS(Dati!$I$2:$I${N+1},Dati!$C$2:$C${N+1},A{i})').number_format=NUM
    s.cell(i,4,f'=IF(B{i}=0,0,C{i}/B{i})').number_format='0.00%;-0.00%;"-"'
    s.cell(i,5,f'=COUNTIF(Dati!$C$2:$C${N+1},A{i})')
e=len(citta)+2; s.cell(e,1,'Totale').font=Font(name=F,bold=True)
s.cell(e,2,f'=SUM(B2:B{e-1})').number_format=NUM; s.cell(e,3,f'=SUM(C2:C{e-1})').number_format=NUM
s.cell(e,4,f'=IF(B{e}=0,0,C{e}/B{e})').number_format='0.00%;-0.00%;"-"'; s.cell(e,5,f'=SUM(E2:E{e-1})')
for col in 'ABCDE': s.column_dimensions[col].width=16
wb.save('../file/prova-2-pesante.xlsx')
