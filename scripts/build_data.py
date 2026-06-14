# -*- coding: utf-8 -*-
"""
臺北市火災與救護統計儀表板 - 資料彙整腳本
讀取 ../../raw_data/ 的原始 CSV，輸出 ../data/data.js（window.* 變數，
讓 index.html 可直接雙擊開啟，不需架伺服器）。

資料來源（data.taipei）：
- 臺北市火災資料統計月報表（108-115 年，每年 _1 檔）
- 臺北市政府消防局119受理電話分析統計
- 臺北市政府消防局緊急救護服務統計（115 年逐月）
- 臺北市各年度消防緊急救護服務（歷年）
- 行政區界：g0v twgeojson（內政部 TWD97 鄉鎮市區界線轉製）
"""
import csv, glob, json, os, re

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.normpath(os.path.join(HERE, '..', '..', 'raw_data'))
OUT = os.path.normpath(os.path.join(HERE, '..', 'data'))
os.makedirs(OUT, exist_ok=True)


def read_csv(path, encoding):
    with open(path, encoding=encoding, errors='replace', newline='') as fh:
        rows = list(csv.reader(fh))
    header = [h.lstrip('﻿').strip() for h in rows[0]]
    return header, [r for r in rows[1:] if len(r) >= 2 and r[0].strip()]


def num(v):
    v = v.strip().replace(',', '')
    if v in ('', '-', '—'):
        return 0
    try:
        return int(float(v))
    except ValueError:
        return 0


def col_idx(header, keyword):
    for i, h in enumerate(header):
        if keyword in h:
            return i
    raise KeyError(keyword + ' not in ' + str(header))


# ---------------------------------------------------------------- 火災月報表
CAT_KEYS = ['建築物', '森林田野', '車輛', '船舶', '航空器', '其他']
HR_KEYS = ['0-3', '3-6', '6-9', '9-12', '12-15', '15-18', '18-21', '21-24']
HGT_KEYS = ['5層以下', '6至10層', '11至20層', '21至30層', '31層以上']
USE_KEYS = ['住宅', '營業場所', '作業場所', '倉庫', '空屋或修建中', '公共設施', '建物用途_其他']

def build_fire():
    records = []
    for path in sorted(glob.glob(os.path.join(RAW, 'fire_*_1.csv'))):
        header, rows = read_csv(path, 'utf-8-sig')
        i_ym = col_idx(header, '民國年月')
        i_d = col_idx(header, '行政區')
        i_t = col_idx(header, '火災統計數值')
        i_cat = [col_idx(header, '火災分類_' + k) for k in CAT_KEYS]
        i_hr = [col_idx(header, '起火時段_' + k) for k in HR_KEYS]
        i_dm = col_idx(header, '死亡人數_男')
        i_df = col_idx(header, '死亡人數_女')
        i_im = col_idx(header, '受傷人數_男')
        i_if = col_idx(header, '受傷人數_女')
        i_loss = col_idx(header, '財物損失')
        i_hgt = [col_idx(header, '建物高度_' + k) for k in HGT_KEYS]
        i_use = []
        for k in USE_KEYS:
            key = k if k.startswith('建物用途_') else '建物用途_' + k
            i_use.append(col_idx(header, key))
        for r in rows:
            ym = r[i_ym].strip()
            if not re.fullmatch(r'\d{5}', ym):
                continue
            d = r[i_d].strip()
            if not d.endswith('區'):
                continue  # 跳過總計列
            records.append({
                'y': int(ym[:3]), 'm': int(ym[3:]), 'd': d,
                't': num(r[i_t]),
                'cat': [num(r[i]) for i in i_cat],
                'hr': [num(r[i]) for i in i_hr],
                'dm': num(r[i_dm]), 'df': num(r[i_df]),
                'im': num(r[i_im]), 'if': num(r[i_if]),
                'loss': num(r[i_loss]),
                'hgt': [num(r[i]) for i in i_hgt],
                'use': [num(r[i]) for i in i_use],
            })
    print('fire records:', len(records))
    return records


# ---------------------------------------------------------------- 119 電話
def build_calls():
    header, rows = read_csv(os.path.join(RAW, 'calls_119.csv'), 'cp950')
    out = []
    for r in rows:
        out.append({
            'year': r[0].strip(),
            'mobile_ok': num(r[1]), 'mobile_bad': num(r[2]),
            'land_ok': num(r[3]), 'land_bad': num(r[4]),
            'sms': num(r[5]), 'fax': num(r[6]), 'total': num(r[7]),
        })
    print('119 rows:', len(out))
    return out


# ---------------------------------------------------------------- 緊急救護
def build_ems():
    header, rows = read_csv(os.path.join(RAW, 'ems_yearly.csv'), 'cp950')
    yearly = [{'year': r[0].strip(), 'total': num(r[1]), 'transported': num(r[2]),
               'no_contact': num(r[3]), 'contact_no_tx': num(r[4]), 'standby': num(r[5])}
              for r in rows]
    header, rows = read_csv(os.path.join(RAW, 'ems_115_monthly.csv'), 'cp950')
    monthly = [{'month': r[0].strip(), 'total': num(r[1]), 'transported': num(r[2]),
                'no_contact': num(r[3]), 'contact_no_tx': num(r[4]), 'standby': num(r[5])}
               for r in rows]
    print('ems yearly:', len(yearly), 'monthly:', len(monthly))
    return yearly, monthly


if __name__ == '__main__':
    fire = build_fire()
    calls = build_calls()
    ems_y, ems_m = build_ems()
    with open(os.path.join(RAW, 'taipei_districts.geojson'), encoding='utf-8') as fh:
        districts = json.load(fh)

    path = os.path.join(OUT, 'data.js')
    with open(path, 'w', encoding='utf-8') as fh:
        fh.write('window.FIRE_MONTHLY = ')
        json.dump(fire, fh, ensure_ascii=False)
        fh.write(';\nwindow.CALLS_119 = ')
        json.dump(calls, fh, ensure_ascii=False)
        fh.write(';\nwindow.EMS_YEARLY = ')
        json.dump(ems_y, fh, ensure_ascii=False)
        fh.write(';\nwindow.EMS_115_MONTHLY = ')
        json.dump(ems_m, fh, ensure_ascii=False)
        fh.write(';\nwindow.TAIPEI_DISTRICTS = ')
        json.dump(districts, fh, ensure_ascii=False)
        fh.write(';\n')
    print('wrote', path, os.path.getsize(path), 'bytes')
