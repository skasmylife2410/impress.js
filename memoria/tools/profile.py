import sys, openpyxl, time
t = time.time()
wb = openpyxl.load_workbook(sys.argv[1], read_only=True, data_only=True)
print('sheets', wb.sheetnames, 'load', round(time.time() - t, 1), 's')
for ws in wb.worksheets:
    n = 0; heads = []; first = None
    for i, row in enumerate(ws.iter_rows(values_only=True)):
        n += 1
        if row and isinstance(row[0], str) and row[0] in ('month',) : heads.append((i, [c for c in row if c is not None][:14]))
        if i == 0: first = row[:14]
    print('==', ws.title, 'rows', n, 'first', first)
    for h in heads[:4]: print('   header at', h[0], h[1])
