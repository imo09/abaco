# Il foglio da cui prova/incolla.mjs copia: una tabella con riga e colonna nascoste, un grafico, e cose che non devono uscire dal foglio.
# Con openpyxl il motore non disegna bene i grafici: qui si usa xlsxwriter.
import datetime, xlsxwriter
wb=xlsxwriter.Workbook('file/da-copiare.xlsx'); wb.set_properties({'created':datetime.datetime(2026,1,1)})
ws=wb.add_worksheet("Dati d'esempio"); se=wb.add_worksheet('Riservato')
f=lambda **p: wb.add_format({'font_name':'Arial',**p})
tit=f(bold=True,font_color='#FFFFFF',bg_color='#2F4858',align='center'); voce=f(); num=f(num_format='#,##0.00')
tot=f(bold=True,top=1); tn=f(bold=True,top=1,num_format='#,##0.00')
ws.write_row('B2',['Mese','Previsto','Fatto','Segreto','Nota'],tit)
for r,(m,p,q) in enumerate([('Gen',1200,1100.5),('Feb',1300,1420),('Mar',900,950),('Apr',1500,1480)],3):
    ws.write(f'B{r}',m,voce); ws.write(f'C{r}',p,num); ws.write_formula(f'D{r}',f'=C{r}+({q-p})',num,q); ws.write(f'E{r}','nascosta',voce); ws.write_blank(f'F{r}',None,voce)
ws.write('B7','riga segreta',voce); ws.set_row(6,None,None,{'hidden':True})
ws.write('B8','Totale',tot); ws.write_formula('C8','=SUM(C3:C6)',tn,4900); ws.write_formula('D8','=SUM(D3:D6)',tn,4950.5); ws.write_blank('E8',None,tot); ws.write('F8','da rivedere',tot)
ws.conditional_format('C3:D6',{'type':'cell','criteria':'>','value':1400,'format':wb.add_format({'bg_color':'#FFC7CE','font_color':'#9C0006'})})
ws.set_column('B:B',20); ws.set_column('C:D',10); ws.set_column('E:E',10,None,{'hidden':True}); ws.set_column('F:F',15)
ws.write('B12','cella estranea'); se.write('A1','foglio estraneo')
n="='Dati d''esempio'"; ch=wb.add_chart({'type':'column'})
for c in 'CD': ch.add_series({'name':f'{n}!${c}$2','categories':f'{n}!$B$3:$B$6','values':f'{n}!${c}$3:${c}$6'})
ch.set_title({'name':'Ore per mese'}); ws.insert_chart('H3',ch); wb.close()
