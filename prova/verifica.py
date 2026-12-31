import zipfile,glob,os,openpyxl,subprocess,warnings; warnings.filterwarnings('ignore')
D='/home/claude/prove/ext/poi/test-data/spreadsheet/'
src=lambda f:{'ricco.xlsx':'/home/claude/prove/file/prova-1-ricco.xlsx','pesante.xlsx':'/home/claude/prove/file/prova-2-pesante.xlsx'}.get(f,D+f)
for p in sorted(glob.glob('out/*.xls?')):
    f=os.path.basename(p); a,b=zipfile.ZipFile(src(f)),zipfile.ZipFile(p)
    A,B=set(a.namelist()),set(b.namelist()); div=[n for n in A&B if a.read(n)!=b.read(n)]
    vba='xl/vbaProject.bin'; print(f,'parti',len(A),'diverse',div,'tolte',A-B,'macro identiche' if vba in A and a.read(vba)==b.read(vba) else '')
    import xml.dom.minidom as m
    for n in div: m.parseString(b.read(n))
