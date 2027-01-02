# mblint — Hardware Probing & Data Confidence

[English](prd-probing-confidence.md)

## 1. 背景

マザーボードの構造化データベースを人手で整備するには、多大な調査・検証コストが必要となる。

一方、LLMによる公開資料の解析と、CPU・チップセットの仕様に基づく決定論的な検証を組み合わせることで、実機を所有していない製品についても有用なデータセットを生成できる可能性がある。

mblintでは、完全な正確性をデータ公開の前提条件とせず、データの根拠、調査確度、観測条件を明示することで、網羅性と信頼性を両立する。

## 2. 目的

- マザーボードのデータセット生成コストを削減する。
- メーカーとの提携や実機購入に依存しないデータ整備を可能にする。
- LLMによる調査・データ生成を自動化する。
- データの根拠と調査確度を機械可読な形式で管理する。
- ユーザーによる実機観測データの提供を可能にする。
- 不確実な情報を含む場合でも、適切な条件下で構成検証を可能にする。

## 3. 基本設計原則

1. 実機を所有していなくてもデータセットを生成できること。
2. 不明な情報を推測によって確定情報に置き換えないこと。
3. 調査結果と実機観測結果を区別すること。
4. LLMによる推論と決定論的な検証を分離すること。
5. データの出典と生成過程を追跡可能にすること。
6. データセット全体ではなく、個々の事実に調査確度を付与すること。
7. 実機観測結果をマザーボードの普遍的な仕様として無条件に一般化しないこと。

## 4. データ取得アーキテクチャ

```mermaid
flowchart TD
    A[CPU仕様] --> D[Research Pipeline]
    B[チップセット仕様] --> D
    C[マザーボード公開資料] --> D
    D --> E[LLMによる情報抽出・推論]
    E --> F[構造化データ]
    F --> G[決定論的な制約検証]
    G --> H[Hardware Database]
    I[ユーザー実機] --> J[mblint probe]
    J --> K[Observation Dataset]
    K --> L[照合・矛盾検出]
    H --> L
    L --> M[Confidence付きデータセット]
    M --> N[mblint-core]
    N --> O[CLI / Web / LLM Agent]
```

### 4.1 Research Pipeline

公開資料を利用したデータ生成工程。

情報源：

- CPU公式仕様
- チップセット公式仕様
- マザーボード製品ページ
- マザーボードマニュアル
- 公開ブロック図
- BIOSリリースノート
- デバイスメーカーの仕様
- 利用条件を満たす第三者公開資料

生成工程：

1. 情報源の取得
2. 製品およびリビジョンの識別
3. LLMによる情報抽出
4. CPU・チップセット仕様との照合
5. トポロジーの推論
6. TOMLへの変換
7. スキーマ検証
8. mblintによる論理検証
9. 出典・調査確度の記録
10. データセットの公開

### 4.2 Hardware Probing

実機から観測可能な情報を収集する工程。

Research Pipelineで生成されたデータの補完、検証、矛盾検出に利用する。

Probingはデータセット生成の必須工程ではない。

## 5. プラットフォーム制約の共通化

CPUおよびチップセットの仕様を再利用可能なデータとして管理する。

### CPU定義

- PCIe Root Complex
- PCIe世代
- レーン数
- Bifurcation対応能力
- チップセット接続インターフェース
- USBコントローラー
- 内蔵デバイス

### チップセット定義

- 上流接続帯域
- 下流PCIeレーン
- PCIe世代
- USBコントローラー
- SATAコントローラー
- ポート構成制約

### マザーボード固有定義

- スロット構成
- 物理配線
- MUX
- プロトコルブリッジ
- 排他条件
- オンボードデバイス
- BIOS依存条件

CPUおよびチップセットの仕様から導出できない基板固有情報は、公式資料または実機観測によって補完する。

共通定義の導入によって、既存のグラフモデルの表現能力を制限してはならない。

## 6. Data Confidence

### 6.1 調査確度の分類

| 区分 | 意味 |
|---|---|
| `observed` | 特定の実機構成で観測された |
| `documented` | メーカー公式資料に明記されている |
| `corroborated` | 独立した複数の情報源で裏付けられている |
| `inferred` | 既知の仕様・制約から論理的に導出された |
| `estimated` | 十分な根拠がなく、推定に依存している |
| `unknown` | 情報が不足している |
| `conflicting` | 複数の情報源または観測結果が矛盾している |

これらは単純な信頼度の順位ではなく、根拠の種類および調査状態を表す。

例えば、実機観測結果が公式仕様よりも常に正しいとは限らない。

### 6.2 Provenance

個々の事実について、可能な限り以下の情報を記録する。

- 情報源のURL
- 資料名
- 資料のバージョン
- ページ番号または参照位置
- 取得日時
- 抽出方法
- 推論根拠
- 検証方法
- 対象製品のリビジョン
- 適用条件
- 関連する実機観測データ

### 6.3 データ表現例

以下は概念例であり、既存TOMLスキーマとの統合方法は別途決定する。

```toml
[[evidence]]
id = "ev-001"
target = "sockets.PCIE1.max_lanes"
status = "documented"

[evidence.source]
type = "manufacturer_manual"
url = "https://example.com/manual.pdf"
page = 24
```

```toml
[[evidence]]
id = "ev-002"
target = "sockets.PCIE1.root"
status = "inferred"
depends_on = ["ev-001", "cpu-spec-001"]
method = "topology_constraint_resolution"
```

既存のハードウェア定義と根拠情報を分離できる構造を優先する。

### 6.4 数値的な信頼度

将来的には統計的に校正された信頼度を付与できるようにする。

ただし、LLMが自己申告した確信度を、そのまま正答確率として扱ってはならない。

数値的な信頼度は、既知の正解データに対する評価結果などに基づいて算出する。

## 7. Hardware Probing CLI

### 7.1 コマンド案

```bash
mblint probe
mblint probe --json
mblint probe --output observation.toml
mblint probe --compare board.toml
```

収集、出力、比較をそれぞれ実行できるようにする。

### 7.2 対応プラットフォーム

| OS | 主な情報源 |
|---|---|
| Linux | sysfs、PCI configuration space、SMBIOS、IOMMU groups |
| Windows | SetupAPI、Configuration Manager API、SMBIOS、WMI/CIM |
| その他 | 将来的な拡張対象 |

OSによって取得可能な情報が異なることを許容する。

### 7.3 収集対象

- マザーボードのメーカー・製品名
- マザーボードリビジョン
- CPUモデル
- チップセット
- BIOSバージョン
- PCIeデバイス
- PCIeトポロジー
- PCIeリンク能力
- ネゴシエーション済みリンク速度・レーン数
- IOMMUグループ（取得可能な場合）
- USBコントローラー
- USBトポロジー
- Thunderbolt・USB4デバイス（取得可能な場合）

### 7.4 Probingの制約

以下の情報は、単一の実機観測から確定できるとは限らない。

- 未使用スロットの物理配線
- 未使用のPCIeレーン
- MUXの全切り替え条件
- 未検証のBifurcation構成
- 別のCPUを搭載した場合の挙動
- 別のBIOS設定における挙動
- 別のBIOSバージョンにおける挙動
- 負荷時の実効帯域

観測不能な情報を、存在しない情報として扱ってはならない。

### 7.5 安全性

Probingは原則として読み取り専用とする。

- PCI configuration spaceへの書き込みを行わない。
- BIOS設定を変更しない。
- デバイスのリセットを行わない。
- ドライバーの設定を変更しない。
- 不要な管理者権限を要求しない。
- 明示的な同意なしに外部通信を行わない。

## 8. Observation Dataset

実機観測結果は、マザーボード定義とは独立したデータとして保存する。

```toml
[observation]
schema_version = 1
board_vendor = "ASRock"
board_model = "Example Board"
bios_version = "1.20"
cpu_model = "Example CPU"
os = "linux"
probe_version = "0.1.0"

[[pci_devices]]
address = "0000:01:00.0"
vendor_id = "10de"
device_id = "1234"
current_link_width = 8
max_link_width = 16
current_link_speed_gtps = 16.0
max_link_speed_gtps = 32.0
```

観測時の構成、条件、ツールのバージョンを保存し、再評価を可能にする。

現在のリンク状態と、デバイスまたは接続経路の最大能力を区別する。

## 9. データ照合・矛盾検出

Research DatasetとObservation Datasetを比較する。

照合結果：

| 状態 | 意味 |
|---|---|
| `consistent` | 観測結果と定義が整合する |
| `contradicted` | 観測結果と定義が矛盾する |
| `additional` | 定義に存在しない情報が観測された |
| `unobservable` | 現在の構成では確認できない |
| `incomparable` | 観測条件が異なるため比較できない |

矛盾が発見された場合、自動的に既存データを上書きしてはならない。

CPU、BIOS、基板リビジョン、搭載デバイス、動作モードの差異を考慮したうえで、定義の修正または適用条件の追加を行う。

## 10. 構成検証への反映

構成検証結果には、判定内容とその根拠の確実性を反映する。

判定状態：

- Compatible
- Incompatible
- Conditional
- Indeterminate

不確実な情報を含む場合でも、確定している制約から判定可能な部分については検証を行う。

例えば、PCIeレーン数は確定しているがIOMMUグループが不明である場合、PCIe帯域の検証は実施し、パススルー可否についてのみ判定不能とする。

データの不確実性と、実際のハードウェア構成上の問題を区別する。

## 11. コミュニティによるデータ提供

ユーザーが自身の実機観測結果を任意で公開できる仕組みを提供する。

既存のGitHubベースのMarketplaceとの統合を検討する。

### プライバシー要件

公開データから以下を除外する。

- シリアル番号
- MACアドレス
- SMBIOS UUID
- ホスト名
- ユーザー名
- IPアドレス
- 個人を識別可能なデバイス情報

ユーザーは公開前に収集内容を確認できるものとする。

投稿データの再配布・加工・商用利用条件を明示する。

第三者による投稿は、信頼済みデータとして無条件に採用しない。

## 12. 品質評価

初期の品質目標として、検証対象となる構造化データの正答率90%以上を設定する。

ただし、正答率だけではデータベースの品質を評価できないため、以下の指標も併用する。

| 指標 | 内容 |
|---|---|
| Accuracy | 検証可能な事実の正答率 |
| Coverage | 必要な情報の取得率 |
| Provenance Coverage | 根拠が付与された情報の割合 |
| Critical Error Rate | 誤購入などにつながる重大な誤判定率 |
| False Compatible Rate | 非互換構成を互換と判定した割合 |
| Conflict Rate | 情報源間の矛盾率 |
| Generation Cost | 1機種あたりのデータ生成費用 |
| Review Cost | 人間による確認・修正時間 |

Unknownを増やすことで見かけ上の正答率を向上させることを防ぐため、AccuracyとCoverageは併記する。

重大な誤判定については、全体の正答率とは独立した品質基準を設定する。

## 13. ロードマップ

### Phase 1 — Research Confidence

- Provenanceのデータモデル
- 調査確度の分類
- Unknown・Conflictingの表現
- 構成検証結果への反映

### Phase 2 — Automated Research

- CPU・チップセット定義の共通化
- LLMによる公開資料の解析
- TOML自動生成
- 決定論的な制約検証
- 生成原価・正答率の評価

### Phase 3 — Linux Probing

- `mblint probe` の実装
- PCIeトポロジーの収集
- SMBIOS情報の収集
- IOMMUグループの収集
- Observation Datasetの出力

### Phase 4 — Windows Probing

- Windows向け情報収集バックエンド
- OS間の観測データ形式の統一
- 取得不能項目の明示

### Phase 5 — Community Integration

- 実機観測データの公開
- Marketplaceとの統合
- データ照合・矛盾検出
- 継続的なデータ更新

## 14. 将来的な事業展開

mblintのデータ生成基盤を、特定のハードウェア分野に依存しない仕組みとして発展させる。

収益化の候補：

- 用途別データセット
- 検証済みデータセット
- 法人向けデータAPI
- 継続的なデータ更新サービス
- PCパーツ販売店への送客

データ生成・根拠管理・制約検証・実機観測・差分更新の仕組みを共通化することで、他の専門データベース事業への横展開を可能にする。

ただし、収益化機能をmblint-coreの必須依存関係にしてはならない。

## 15. 非目標

- 全マザーボードの購入および実機検証
- すべてのデータの完全性の保証
- LLMによる推定結果の無条件な採用
- 強制的なテレメトリー収集
- 実機観測だけによる完全な基板配線の復元
- メーカーとの提携を前提としたデータ整備
