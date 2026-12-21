from pathlib import Path
import subprocess
import docx,openpyxl
out=Path('evidence/sprint')
out.mkdir(parents=True,exist_ok=True)
(out/'terms.csv').write_text('Term,Skip\nLiver,x\nliver,y')
(out/'terms.txt').write_text('Portal vein, hepatic vessels')
(out/'terms.md').write_text('- Biliary system\n- Cell membrane')
d=docx.Document()
d.add_paragraph('Hepatic anatomy')
d.add_paragraph('Hepatocyte',style='List Bullet')
d.add_table(rows=1,cols=1).cell(0,0).text='Water'
d.save(out/'terms.docx')
x=openpyxl.Workbook()
x.active.append(['Skip'])
sheet=x.create_sheet('Terms')
sheet.append(['Id','Name'])
sheet.append([1,'Osmosis'])
x.save(out/'terms.xlsx')
subprocess.run(['ffmpeg','-v','error','-y','-i','fixtures/voice.wav','-filter_complex','[0]apad=pad_dur=1.5[a];[0]atempo=1.15[b];[a][b]concat=n=2:v=0:a=1',str(out/'Sections.wav')],check=True)
for i in range(3):
 (out/f'Art{i}.svg').write_text(Path('fixtures/cell.svg').read_text().replace('#7064cb',f'#ec77a{i}'))
