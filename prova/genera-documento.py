# Crea i documenti Word di prova, con dati inventati: python3 prova/genera-documento.py CARTELLA   (serve python-docx)
import docx, io, sys, struct, zipfile, zlib
from docx.shared import Pt, Cm, RGBColor
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import qn, nsdecls
from docx.opc.part import Part
from docx.opc.packuri import PackURI
def png():
    w=h=60; raw=b''.join(b'\0'+bytes([40,110,90])*w for _ in range(h))
    c=lambda t,d: struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d))
    return b'\x89PNG\r\n\x1a\n'+c(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0))+c(b'IDAT',zlib.compress(raw))+c(b'IEND',b'')

def campo(p,istr,testo):
    for k,v in (('begin',None),('instr',istr),('separate',None),('t',testo),('end',None)):
        r=p.add_run()._r
        if k=='instr': e=OxmlElement('w:instrText'); e.set(qn('xml:space'),'preserve'); e.text=v
        elif k=='t': e=OxmlElement('w:t'); e.text=v
        else: e=OxmlElement('w:fldChar'); e.set(qn('w:fldCharType'),k)
        r.append(e)
def crea(nome, sezioni):
    d=docx.Document()
    d.sections[0].header.paragraphs[0].text='Relazione di prova - Ditta Esempio'
    p=d.sections[0].footer.paragraphs[0]; p.add_run('Pagina '); campo(p,' PAGE ','1')
    d.add_heading('Relazione tecnica di prova',0)
    campo(d.add_paragraph(),' TOC \\o "1-3" \\h \\z \\u ','Indice da aggiornare')
    for s in range(1,sezioni+1):
        d.add_heading(f'Sezione {s}: fornitura',1)
        p=d.add_paragraph('Il fornitore consegna il materiale entro '); r=p.add_run('30 giorni'); r.bold=True
        p.add_run(' dalla data dell\'ordine, salvo diverso accordo scritto fra le parti. '); r=p.add_run('Il ritardo comporta una penale.'); r.italic=True; r.font.color.rgb=RGBColor(0x80,0,0)
        d.add_heading(f'Dettagli {s}',2)
        for v in ('verifica dei documenti','controllo delle quantità','firma del verbale'): d.add_paragraph(v,style='List Number')
        for v in ('cemento','acciaio'): d.add_paragraph(v,style='List Bullet')
        t=d.add_table(rows=1,cols=3,style='Light Grid Accent 1')
        for c,x in zip(t.rows[0].cells,('Voce','Quantità','Importo')): c.text=x
        for a in (('Cemento','10','1.200,00'),('Acciaio','4','3.450,50'),('Totale','','4.650,50')):
            for c,x in zip(t.add_row().cells,a): c.text=x
        t.rows[3].cells[0].merge(t.rows[3].cells[1])
    d.add_picture(io.BytesIO(png()),width=Cm(3))
    p=d.add_paragraph('Paragrafo con commento e con una revisione di altri: ')
    r=p.add_run('importo da confermare'); d.add_comment(r,text='Da verificare con la contabilità',author='Mario Rossi',initials='MR')
    p._p.append(parse_xml(f'<w:ins {nsdecls("w")} w:id="901" w:author="Mario Rossi" w:date="2026-12-01T10:00:00Z"><w:r><w:t xml:space="preserve"> entro marzo</w:t></w:r></w:ins>'))
    p._p.append(parse_xml(f'<w:del {nsdecls("w")} w:id="902" w:author="Mario Rossi" w:date="2026-12-01T10:00:00Z"><w:r><w:delText xml:space="preserve"> entro aprile</w:delText></w:r></w:del>'))
    d.element.body.insert(len(d.element.body)-1, parse_xml(f'<w:sdt {nsdecls("w")}><w:sdtPr><w:alias w:val="Cliente"/><w:tag w:val="cliente"/><w:text/></w:sdtPr><w:sdtContent><w:p><w:r><w:t>Cliente Esempio Srl</w:t></w:r></w:p></w:sdtContent></w:sdt>'))
    d.save(nome)
# Nota, collegamento, a capo, tabulazione, revisioni di altri, campo modulo in riga, formula, emoji
def difficile(nome):
    d=docx.Document()
    d.add_heading('Casi difficili',1)
    p=d.add_paragraph('Con nota a piè'); p._p.append(parse_xml(f'<w:r {nsdecls("w")}><w:footnoteReference w:id="2"/></w:r>')); p.add_run(' e testo dopo.')
    fn=f'''<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:footnotes {nsdecls("w")}><w:footnote w:type="separator" w:id="0"><w:p><w:r><w:separator/></w:r></w:p></w:footnote><w:footnote w:type="continuationSeparator" w:id="1"><w:p><w:r><w:continuationSeparator/></w:r></w:p></w:footnote><w:footnote w:id="2"><w:p><w:r><w:footnoteRef/></w:r><w:r><w:t xml:space="preserve"> Testo della nota 30 giorni.</w:t></w:r></w:p></w:footnote></w:footnotes>'''
    part=Part(PackURI('/word/footnotes.xml'),'application/vnd.openxmlformats-officedocument.wordprocessingml.footnotes+xml',fn.encode(),d.part.package)
    d.part.relate_to(part,'http://schemas.openxmlformats.org/officeDocument/2006/relationships/footnotes')
    p=d.add_paragraph('Vedi il '); rid=d.part.relate_to('https://example.com','http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink',is_external=True)
    p._p.append(parse_xml(f'<w:hyperlink {nsdecls("w","r")} r:id="{rid}"><w:r><w:t>sito della ditta</w:t></w:r></w:hyperlink>')); p.add_run(' per i dettagli.')
    p=d.add_paragraph('Prima riga'); p.add_run().add_break(); p.add_run('seconda riga\tcon tabulazione')
    p=d.add_paragraph('Importo '); p._p.append(parse_xml(f'<w:ins {nsdecls("w")} w:id="5" w:author="Mario Rossi" w:date="2026-12-01T10:00:00Z"><w:r><w:t xml:space="preserve">di 500 euro </w:t></w:r></w:ins>')); p._p.append(parse_xml(f'<w:del {nsdecls("w")} w:id="6" w:author="Mario Rossi" w:date="2026-12-01T10:00:00Z"><w:r><w:delText xml:space="preserve">di 400 euro </w:delText></w:r></w:del>')); p.add_run('netti.')
    p=d.add_paragraph(); p._p.append(parse_xml(f'<w:sdt {nsdecls("w")}><w:sdtPr><w:alias w:val="Nome"/><w:text/></w:sdtPr><w:sdtContent><w:r><w:t>Cliente in linea</w:t></w:r></w:sdtContent></w:sdt>')); p.add_run(' dopo il campo modulo')
    p=d.add_paragraph('Formula: '); p._p.append(parse_xml('<m:oMath xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"><m:r><m:t>a+b</m:t></m:r></m:oMath>'))
    d.add_paragraph('Emoji 😀 e trattino unificatore\u00a0fisso e\u2011ok')
    d.add_paragraph('')
    t=d.add_table(rows=1,cols=2); t.rows[0].cells[0].text='A'; t.rows[0].cells[1].text='B'
    d.add_paragraph('Ultimo paragrafo.')
    d.save(nome)
# Lo stesso documento dichiarato con macro: il progetto delle macro è finto, serve solo a vedere che si apre in sola lettura
def macro(da, nome):
    with zipfile.ZipFile(da) as a, zipfile.ZipFile(nome,'w',zipfile.ZIP_DEFLATED) as b:
        for i in a.namelist():
            x=a.read(i)
            if i=='[Content_Types].xml': x=x.replace(b'application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml',b'application/vnd.ms-word.document.macroEnabled.main+xml').replace(b'</Types>',b'<Override PartName="/word/vbaProject.bin" ContentType="application/vnd.ms-office.vbaProject"/></Types>')
            if i=='word/_rels/document.xml.rels': x=x.replace(b'</Relationships>',b'<Relationship Id="rIdVba" Type="http://schemas.microsoft.com/office/2006/relationships/vbaProject" Target="vbaProject.bin"/></Relationships>')
            b.writestr(i,x)
        b.writestr('word/vbaProject.bin',b'finto')
cartella = sys.argv[1] if len(sys.argv) > 1 else '.'
crea(f'{cartella}/documento-ricco.docx', 3)
crea(f'{cartella}/documento-lungo.docx', 300)
difficile(f'{cartella}/documento-difficile.docx')
macro(f'{cartella}/documento-ricco.docx', f'{cartella}/macro-documento.docm')
