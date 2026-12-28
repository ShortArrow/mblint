# 基準ボード

[English](reference-boards.md)

基準ボードは、このリポジトリのデータルート `data/boards/` の下に記述した実在のマザーボードです。テストではこれらのボードを使って rig を評価するため、架空の例ではなく、実在のボードに照らしてスキーマとパスの妥当性を検証できます。

## ボード

AM5 と LGA1851 のそれぞれについて、ASUS、ASRock、GIGABYTE、MSI からボードを 1 枚ずつ選びます。

| ソケット | メーカー | 型番 | ファイル |
| --- | --- | --- | --- |
| AM5 | MSI | MAG X870E TOMAHAWK WIFI | `data/boards/msi/mag_x870e_tomahawk_wifi.toml` |
| AM5 | ASUS | ProArt X870E-CREATOR WIFI | `data/boards/asus/proart_x870e_creator_wifi.toml` |
| AM5 | GIGABYTE | B850M D3HP | `data/boards/gigabyte/b850m_d3hp.toml` |
| AM5 | ASRock | X870 Taichi Creator | `data/boards/asrock/x870_taichi_creator.toml` |
| LGA1851 | MSI | MAG Z890 TOMAHAWK WIFI | `data/boards/msi/mag_z890_tomahawk_wifi.toml` |
| LGA1851 | ASUS | ROG STRIX Z890-F GAMING WIFI | `data/boards/asus/rog_strix_z890_f_gaming_wifi.toml` |
| LGA1851 | GIGABYTE | Z890 AERO G | `data/boards/gigabyte/z890_aero_g.toml` |
| LGA1851 | ASRock | Z890 Steel Legend WiFi | `data/boards/asrock/z890_steel_legend_wifi.toml` |

## 出典

- すべての値は、そのボードのメーカーによる英語版マニュアルから取ります。`source_manual` はその URL、`source_page` は拡張スロットとストレージを一覧にしたページです。各ノードの上のコメントに、値を読んだページを、マニュアルに印刷されたページ番号で書きます。
- ボードは、そのボードに最も多くのレーンを提供する CPU ファミリーを前提に記述し、ファイル先頭のコメントにそのファミリー名を書きます。
- ソケットの id は、マニュアルがそのコネクタにつけた名前から `.` を除いたものとします。`M.2_1` は `M2_1` と書きます。
- マニュアルに書かれていない値は、推測せずに省きます。マニュアルの配置図から読んだスロットの位置は、書かれている値として扱います。
- マニュアルに上流の接続先が記載されていない Type-C ポートには、`parent = "unknown"` と書きます。マニュアルに DisplayPort 出力の記載があってもレーン数の記載が無いポートには、`dp_alt_max_lanes = "unknown"` と書きます。
- マニュアルにはルートが供給するレーン数の記載が無いため、ルートの `lanes` には、そのルートから出るものとしてマニュアルに記載されたレーン数の合計を使います。`generation` には、それらのレーンの中で最も高い世代を使います。
- `iommu_group` は、Linux 上でそのボードを観察した結果だけを書きます。
