# 臺北市火災與救護統計儀表板

「體驗生成式 AI 開發應用程式」示範專案 — 純前端統計儀表板，**雙擊 `index.html` 即可開啟**（資料已內嵌，不需架伺服器、不需金鑰）。

![分頁](docs/preview.png)

## 功能

| 分頁 | 內容 |
|---|---|
| **總覽** | 年度 KPI 卡（火災次數／死亡／受傷／財損／119 話務量）、歷年火災與死傷趨勢、歷年財損、各行政區 8 年堆疊比較 |
| **火災地圖分析** | 行政區火災熱度地圖（Leaflet choropleth，可切換年度與指標、點擊行政區篩選）、起火時段、火災分類、逐月趨勢、建物用途，以及「行政區 × 起火時段」熱力圖 |
| **119 與緊急救護** | 119 各進線方式堆疊圖、有效電話比例趨勢、救護出勤 KPI、自動產生的觀察重點 |

## 資料來源（臺北市資料大平臺 data.taipei）

| 資料集 | 期間 | 下載 API（rid） |
|---|---|---|
| 臺北市火災資料統計月報表（每年 `_1` 檔） | 民國 108–115 年逐月 × 12 行政區 | 例 115 年：`ffab4032-90e2-4493-bc08-0b06896ea761` |
| 臺北市政府消防局 119 受理電話分析統計 | 109–115 年 | `0f5d2a16-fe38-4323-b881-818f3e0b97d5` |
| 臺北市政府消防局緊急救護服務統計（115 年逐月） | 115 年 | `f5140345-edcd-4d64-90a7-f41edc412dab` |
| 臺北市各年度消防緊急救護服務 | 歷年 | `4f20b1bc-80ef-4699-8e62-3c8d4c67e7f9` |

下載端點格式：
```
https://data.taipei/api/frontstage/tpeod/dataset/resource.download?rid={rid}
```

行政區界圖：[g0v/twgeojson](https://github.com/g0v/twgeojson)（內政部鄉鎮市區界線轉製，篩選臺北市 12 區）。

## 專案結構

```
tp_fire_info_dashboard/
├── index.html          # 主頁（三分頁）
├── css/style.css
├── js/app.js           # 圖表與地圖邏輯（Chart.js + Leaflet）
├── data/data.js        # 內嵌資料（build_data.py 產生）
└── scripts/build_data.py  # 資料彙整腳本
```

## 更新資料

1. 從 data.taipei 重新下載 CSV 到 `../raw_data/`（rid 見上表；新年度檔案請至[資料集頁面](https://data.taipei/dataset/detail?id=fddbf5f6-83e6-4505-af5e-0f0dd299df92)取得新 rid）
2. 執行 `python scripts/build_data.py` 重新產生 `data/data.js`

## 技術備註

- 前端零建置（no build）：Leaflet 1.9.4 + Chart.js 4.4（CDN）
- 月報表的「-」代表 0；115 年僅含已公布月份，圖上自動標示「115年(1-N月)」
- 財物損失單位為千元（原始資料定義）
- 需網路載入地圖底圖（OpenStreetMap）與 CDN 程式庫；其餘皆離線可用
