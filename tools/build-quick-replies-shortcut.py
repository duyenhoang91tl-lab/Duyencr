import pandas as pd
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment
SRC='/mnt/user-data/uploads/quick_replies_Hien_Tour_da_chuan_hoa.xlsx'
q=pd.read_excel(SRC,sheet_name='quick_replies')
M={0:'chao.chung',1:'gia.nhankimcat2027',2:'ynghia.nhantui',3:'gia.nhantui',
4:'menh.kim.nhantui',5:'menh.tho.nhantui',6:'menh.thuy.nhantui',7:'menh.moc.nhantui',8:'menh.hoa.nhantui',
9:'niemtin.nhantui',10:'tvthem.nhantui',11:'tvthem.korepchao.nhantui',
12:'chao.cbkim2027.vang',13:'gia.cbkim2027.daytet',14:'gia.lacvienman',15:'ynghia.lacvienman.ngocbich',
16:'gia.nhankim2026',17:'gia.matcotui',18:'ynghia.matcotui',19:'coc.stk',20:'gia.vonghlyphuong.charmtui',
21:'coc.giaidap.1',22:'coc.giaidap.2',23:'coc.lydo',24:'ynghia.chuoingoc',25:'gia.lactuimixbi',
26:'menh.kim.lactuimixbi',27:'menh.tho.lactuimixbi',28:'menh.thuy.lactuimixbi',29:'menh.moc.lactuimixbi',30:'menh.hoa.lactuimixbi',
31:'gia.lacduyenmenh',32:'tvthem.lacduyenmenh',33:'gia.lacchuom',
34:'coc.yeucau',35:'coc.chuack',36:'coc.khongck.thuship',
37:'chatlieu.vang10k',38:'size.tangsizenhan',39:'chinhsach.thulaivang',40:'niemtin.emhien',41:'chinhsach.doihang',
42:'sdt.nhantaiday',43:'do.nhan',44:'chatlieu.vang10k.xinmau',45:'chinhsach.luuynhanhang',46:'ynghia.dongnguon',
47:'gia.nhanvocuc',48:'gia.nhannhatnguyet',49:'gia.laccobonla',50:'chao.lactuinguon',51:'chao.tourvip',
52:'niemtin.quacuahang',53:'chedat.1',54:'gia.nhantyhuu',55:'ynghia.binhdathachanhngusac',56:'chinhsach.kiemdinh',
57:'chatlieu.daybac.khongsang',58:'chao.nhankhainguyen',59:'ynghia.charmngoc',60:'gia.cbnhankim.lacvienman',
61:'gia.vongcaudonlamthuy',62:'chao.cb3dailoc',63:'gia.cb3dailoc',64:'ck.nhacnho',65:'gia.lacnhuynguyen',
66:'do.vongtay',67:'ck.phanconlai',68:'tvthem.nhankim.nam2026vs2027',69:'tvthem.vong.korepgia',70:'tvthem.nhan.korepgia',
71:'tvthem.nhankim.deongontro',72:'gia.nhankimphuquy',73:'gia.cb2nhankim',74:'gia.cb3kim',75:'menh.bangmau',
76:'gia.dochobe',77:'chinhsach.baohanh',78:'chao.lai',79:'chedat.2',80:'gia.cbnhankim.lacnhuynguyen',
81:'cod.luuy',82:'chinhsach.deovuatay',83:'tvthem.chotdon',84:'gia.nhanbachdiep',85:'chatlieu.khonglamvangtrang',
86:'ctkm.nhankimcat',87:'gia.lackimnhuy.daytet',88:'gia.lackimnhuy.ngoc',89:'gia.lackimnhuy.vang',90:'chao.lackimnhuy',
91:'tvthem.lackimnhuy.vang',92:'gia.cb3phuc',93:'sdt.xindiachi',94:'gia.daynguyenuoc',95:'ynghia.nhankimcat2027',
96:'repcmt.nhankimcat2027',97:'tvthem.nhankim.deocungtyhuu',98:'tvthem.nhankim.moinam1mau',99:'tvthem.luongvang',
100:'tvthem.lackimnhuy',101:'chao.cbchieugiu',102:'gia.cbchieugiu',103:'chao.cbkimtuilacnhuy',104:'gia.cbkimtuilacnhuy',
105:'gia.cbnhankim.vocuc',106:'gia.cbnhankim.vocuc.lacvocuc',107:'gia.cbkim2027.ngoc',108:'gia.cbkim2027.vang',
109:'gia.lackimnhuy.3loai',110:'ctkm.cbtamloc',111:'ctkm.nhantui',112:'chatlieu.vang10k.xuongtone',113:'ynghia.thachanhtocvang',
114:'ynghia.luthongnam',115:'cod.5trieu',116:'gia.cbkimbachdiep',117:'ynghia.cbtamloc',118:'tvthem.tourvip',
119:'chao.cbchieugiu.bieutuong',120:'gia.daytreodt',121:'ctkm.lackimnhuy.vang',122:'ctkm.cbkim2027.vang',123:'ctkm.cbchieugiu',
124:'chao.lackimbac',125:'gia.lackimbac.10khachdau',126:'menh.moc.lackimbac',127:'menh.kim.lackimbac',128:'menh.thuy.lackimbac',
129:'menh.tho.lackimbac',130:'menh.hoa.lackimbac',131:'tvthem.lackimbac.moilai',132:'chedat.lackimbac',133:'gia.cbkimtuibac',
134:'ynghia.daythantai',135:'gia.nhankimphuquy.topaz',136:'gia.khuyentaitui',137:'chao.matcotyhuu',138:'tvthem.khachthamkhao',
139:'ynghia.ngocuocvocuc.bo',140:'ynghia.ngocuocvocuc.nhan',141:'ynghia.ngocuocvocuc.khuyen',142:'ynghia.ngocuocvocuc.daychuyen',
143:'gia.lackimbac.giam10',144:'ynghia.ngocuocvocuc.lac',145:'gia.lackimvangda',146:'gia.khuyendanguyettinh',147:'gia.lactuida',
148:'ynghia.vongcautui',149:'ynghia.daymatuoc',150:'ynghia.vongcautui.5ngoc',151:'ynghia.vongcautui.3ngoc',
152:'ynghia.dayduyenmenh',153:'coc.mienship200k'}
# topic cho mẫu gốc để trống (tự điền theo nhóm; đánh dấu trong sheet đối chiếu)
TF={0:'Chào / Chung',37:'Chất liệu',38:'Size & đo tay',39:'Chính sách',40:'Tạo niềm tin',41:'Chính sách',42:'Chào / Chung',
43:'Size & đo tay',44:'Chất liệu',45:'Chính sách',46:'Ý nghĩa chung',52:'Tạo niềm tin',53:'Chê đắt',56:'Chính sách',57:'Chất liệu',
59:'Ý nghĩa chung',64:'Thanh toán',66:'Size & đo tay',67:'Thanh toán',68:'Nhẫn Kim 2026',69:'Tư vấn thêm',70:'Tư vấn thêm',
77:'Chính sách',78:'Chào / Chung',79:'Chê đắt',81:'Thanh toán',82:'Chính sách',83:'Tư vấn thêm',85:'Chất liệu',93:'Chào / Chung',
99:'Chất liệu',112:'Chất liệu',113:'Ý nghĩa chung',117:'Ưu đãi',138:'Tư vấn thêm'}
g=q.groupby('quickReplyIndex',sort=True).agg(topic=('topic','first'),old=('shortcut','first'))
assert set(g.index)==set(M), set(g.index)^set(M)
assert len(set(M.values()))==len(M),'trùng shortcut'
rows=[]
for i,r in g.iterrows():
    t=r.topic; filled=False
    if pd.isna(t): t=TF[i]; filled=True
    rows.append((t,M[i],'' if pd.isna(r.old) else r.old,'có' if filled else ''))
for t,s,_,_ in rows: assert ' ' not in s and s==s.lower() and s.isascii()
rows.sort(key=lambda x:x[1])
wb=Workbook(); ws=wb.active; ws.title='topic_shortcut'
hf=Font(name='Arial',bold=True,color='FFFFFF'); fill=PatternFill('solid',fgColor='1F4E78'); nf=Font(name='Arial')
ws.append(['topic','shortcut'])
for t,s,_,_ in rows: ws.append([t,s])
ws2=wb.create_sheet('doi_chieu'); ws2.append(['shortcut mới','shortcut cũ','topic','topic tự điền (gốc để trống)'])
for t,s,o,f in rows: ws2.append([s,o,t,f])
ws3=wb.create_sheet('mau_dat_ten')
for r in [['Mẫu','nhóm.sảnphẩm[.chitiết] — chữ thường, không dấu, không khoảng trắng, ngăn bằng dấu chấm'],
['Nhóm (đứng đầu)','Ý nghĩa'],['chao','Câu chào / mở đầu tư vấn'],['gia','Báo giá'],['ctkm','Khuyến mãi / ưu đãi'],['ynghia','Ý nghĩa sản phẩm'],
['menh','Hợp mệnh (menh.kim / tho / thuy / moc / hoa . sảnphẩm)'],['tvthem','Tư vấn thêm / khách còn băn khoăn'],['chedat','Khách chê đắt'],
['coc','Cọc / chuyển khoản cọc'],['ck','Chuyển khoản phần còn lại, nhắc chuyển khoản'],['cod','Lưu ý đơn COD'],['chinhsach','Đổi hàng, bảo hành, kiểm định...'],
['chatlieu','Chất liệu vàng, bạc, đá'],['do / size','Hướng dẫn đo tay, tăng size'],['niemtin','Tạo niềm tin'],['sdt','Xin / cho số điện thoại'],['repcmt','Trả lời bình luận'],
['Ví dụ','gia.nhankimcat2027 · menh.kim.nhantui · ynghia.vongcautui.5ngoc · gia.cbkim2027.daytet · coc.stk']]: ws3.append(r)
for w,widths in ((ws,(34,42)),(ws2,(40,40,32,28)),(ws3,(18,90))):
    for i,x in enumerate(widths): w.column_dimensions[chr(65+i)].width=x
    for row in w.iter_rows():
        for c in row: c.font=nf
    w.freeze_panes='A2'
for w in (ws,ws2):
    for c in w[1]: c.font=hf; c.fill=fill
    w.auto_filter.ref=w.dimensions
for c in ws3[1]: c.font=Font(name='Arial',bold=True)
wb.save('/home/claude/work/quick_replies_Hien_Tour_viet_tat_moi.xlsx')
print(len(rows),'mẫu; tự điền topic:',sum(1 for r in rows if r[3]))
