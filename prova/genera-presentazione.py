# Crea le presentazioni PowerPoint di prova, con dati inventati, e quella vuota di app/nuovo.pptx: python3 prova/genera-presentazione.py CARTELLA   (serve python-pptx). presentazione-vecchia.ppt è il file vuoto con due testi, convertito con LibreOffice
import io, re, struct, sys, zlib
from pptx import Presentation
from pptx.chart.data import CategoryChartData
from pptx.dml.color import RGBColor
from pptx.enum.chart import XL_CHART_TYPE
from pptx.enum.shapes import MSO_SHAPE, PP_PLACEHOLDER
from pptx.oxml import parse_xml
from pptx.util import Cm, Pt
def png():
    w=h=60; raw=b''.join(b'\0'+bytes([178,58,16])*w for _ in range(h))
    c=lambda t,d: struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d))
    return b'\x89PNG\r\n\x1a\n'+c(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0))+c(b'IDAT',zlib.compress(raw))+c(b'IEND',b'')
def testi(corpo, righe):
    for i,(livello,t) in enumerate(righe):
        p=corpo.paragraphs[0] if i==0 else corpo.add_paragraph()
        p.text=t; p.level=livello
def ricca(nome):
    d=Presentation(); d.slide_width=Cm(33.867); d.slide_height=Cm(19.05); L=d.slide_layouts
    s=d.slides.add_slide(L[0]); s.shapes.title.text='Piano di consegna'; s.placeholders[1].text='Ditta Esempio, riunione di avvio'
    s=d.slides.add_slide(L[1]); s.shapes.title.text='Tempi'
    testi(s.placeholders[1].text_frame,[(0,'Consegna entro 30 giorni dall\'ordine'),(1,'verifica dei documenti'),(1,'controllo delle quantità'),(0,'Collaudo entro marzo')])
    p=s.placeholders[1].text_frame.add_paragraph(); p.add_run().text='Penale di '; r=p.add_run(); r.text='500 euro'; r.font.bold=True; r.font.color.rgb=RGBColor(0xB2,0x3A,0x10); p.add_run().text=' per ogni ritardo'
    s.notes_slide.notes_text_frame.text='Ricordare i 30 giorni del contratto.'
    s=d.slides.add_slide(L[5]); s.shapes.title.text='Importi'
    t=s.shapes.add_table(4,3,Cm(2),Cm(5),Cm(20),Cm(6)).table
    for r,riga in enumerate((('Voce','Quantità','Importo'),('Cemento','10','1.200,00'),('Acciaio','4','3.450,50'),('Totale','','4.650,50'))):
        for c,x in enumerate(riga): t.cell(r,c).text=x
    t.cell(3,0).merge(t.cell(3,1))
    s=d.slides.add_slide(L[5]); s.shapes.title.text='Andamento'
    dati=CategoryChartData(); dati.categories=['Gennaio','Febbraio','Marzo']; dati.add_series('Consegne',(4,7,9))
    s.shapes.add_chart(XL_CHART_TYPE.COLUMN_CLUSTERED,Cm(2),Cm(5),Cm(14),Cm(10),dati)
    s.shapes.add_picture(io.BytesIO(png()),Cm(20),Cm(5),Cm(3))
    f=s.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE,Cm(20),Cm(10),Cm(8),Cm(3)); f.text_frame.text='Obiettivo: 30 giorni'
    g=s.shapes.add_group_shape(); b=g.shapes.add_textbox(Cm(20),Cm(14),Cm(8),Cm(2)); b.text_frame.text='Testo in un gruppo'
    s._element.append(parse_xml('<p:transition xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" spd="slow"><p:fade/></p:transition>'))
    s=d.slides.add_slide(L[1]); s.shapes.title.text='Domande'; testi(s.placeholders[1].text_frame,[(0,'Chi firma il verbale?')]); s._element.set('show','0')
    d.save(nome)
# Campi, formula, collegamento, a capo, e una pagina delle note senza il suo riquadro.
def difficile(nome):
    spazi='xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"'
    def paragrafi(forma,pezzi):
        corpo=forma.text_frame._txBody
        for p in list(corpo.p_lst): corpo.remove(p)
        for x in pezzi: corpo.append(parse_xml(f'<a:p {spazi}>{x}</a:p>'))
    r=lambda t: f'<a:r><a:rPr lang="it-IT"/><a:t>{t}</a:t></a:r>'
    campo='<a:fld id="{B6F15528-21DE-4FAA-801E-634DDDAF4B2B}" type="slidenum"><a:rPr lang="it-IT"/><a:t>1</a:t></a:fld>'
    formula='<a14:m xmlns:a14="http://schemas.microsoft.com/office/drawing/2010/main"><m:oMath xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"><m:r><m:rPr/><m:t>x+y</m:t></m:r></m:oMath></a14:m>'
    d=Presentation(); L=d.slide_layouts
    s=d.slides.add_slide(L[1]); s.shapes.title.text='Uno'
    dove=s.part.relate_to('http://example.com/','http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink',is_external=True)
    paragrafi(s.placeholders[1],[r('Pagina ')+campo+r(' di dieci'),f'<a:r><a:rPr lang="it-IT"><a:hlinkClick r:id="{dove}"/></a:rPr><a:t>Vai al sito</a:t></a:r>',r('Area ')+formula+r(' in metri'),r('Consegna, poi collaudo'),r('Riga uno')+'<a:br><a:rPr lang="it-IT"/></a:br>'+r('riga due')])
    s=d.slides.add_slide(L[1]); paragrafi(s.shapes.title,[campo]); paragrafi(s.placeholders[1],[campo])
    s=d.slides.add_slide(L[1]); s.shapes.title.text='Tre'; s.placeholders[1].text='Consegna in 30 giorni'
    for x in list(s.notes_slide.placeholders):
        if x.placeholder_format.type==PP_PLACEHOLDER.BODY: x._element.getparent().remove(x._element)
    for t in ('Quattro','Cinque','Sei'): s=d.slides.add_slide(L[1]); s.shapes.title.text=t
    d.save(nome)
def lunga(nome):
    d=Presentation()
    for i in range(1,201):
        s=d.slides.add_slide(d.slide_layouts[1]); s.shapes.title.text=f'Fase {i}'
        testi(s.placeholders[1].text_frame,[(0,f'Consegna della parte {i} entro 30 giorni'),(1,'verifica dei documenti'),(1,'controllo delle quantità'),(0,'Firma del verbale di avanzamento, con le eventuali osservazioni delle parti presenti alla riunione')])
    d.save(nome)
# Il file vuoto di "Nuova": 16:9, sei layout con i nomi italiani, i colori neutri di Office, una diapositiva titolo.
NOMI={'Title Slide':'Titolo','Title and Content':'Titolo e contenuto','Section Header':'Intestazione sezione','Two Content':'Due contenuti','Title Only':'Solo titolo','Blank':'Vuota'}
COLORI={'dk2':'44546A','lt2':'E7E6E6','accent1':'4472C4','accent2':'ED7D31','accent3':'A5A5A5','accent4':'FFC000','accent5':'5B9BD5','accent6':'70AD47','hlink':'0563C1','folHlink':'954F72'}
def vuota(nome):
    d=Presentation(); largo=12192000; k=largo/d.slide_width; d.slide_width=largo; M=d.slide_master
    for l in list(d.slide_layouts):
        if l.name in NOMI: l._element.cSld.set('name',NOMI[l.name])
        else: d.slide_layouts.remove(l)
    for x in [*M.shapes,*(y for l in d.slide_layouts for y in l.shapes)]:
        for v in x._element.iter('{http://schemas.openxmlformats.org/drawingml/2006/main}xfrm'): v.off.x=round(v.off.x*k); v.ext.cx=round(v.ext.cx*k)
    parte=next(r.target_part for r in M.part.rels.values() if r.reltype.endswith('/theme')); t=parte.blob.decode()
    for c,v in COLORI.items(): t=re.sub(rf'(<a:{c}><a:srgbClr val=")[0-9A-F]{{6}}',rf'\g<1>{v}',t)
    parte._blob=t.encode()
    d.slides.add_slide(d.slide_layouts[0]); d.core_properties.title=''; d.core_properties.author=''; d.core_properties.last_modified_by=''; d.core_properties.comments=''
    for p in (d.part.package,d.part):   # anteprima, stampante e statistiche del modello di partenza
        for i,r in list(p._rels.items()):
            if r.reltype.endswith(('/thumbnail','/printerSettings','/extended-properties')): p._rels.pop(i)
    for q in d.part.package.iter_parts():   # la lingua del controllo ortografico
        if hasattr(q,'_element'):
            for v in q._element.iter():
                if v.get('lang'): v.set('lang','it-IT')
    d.save(nome)
cartella = sys.argv[1] if len(sys.argv) > 1 else '.'
ricca(f'{cartella}/presentazione-ricca.pptx')
difficile(f'{cartella}/presentazione-difficile.pptx')
lunga(f'{cartella}/presentazione-lunga.pptx')
vuota('app/nuovo.pptx')
