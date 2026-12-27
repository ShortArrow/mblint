# 利用者の行動と、利用者が期待すること

[English](user-actions.md)

利用者が mblint でとりうるすべての行動を、その結果を変える状態と突き合わせる。各行は一つの Given / When / Then で、利用者が期待するとおりに書く。行は、状態が結果を変えるときに分ける。同じ結果になる状態は一つの行にまとめる。

## 行の読み方

| 列 | 意味 |
| --- | --- |
| id | 行の変わらない名前である。その行を固定する試験は、Given、When、Then を名前に含む。 |
| 根拠 | Then の根拠とした仕様の行である。仕様に定めが無いところは `expectation`（期待）とする。期待は利用者が当然と考える動きで、まだ要件ではない。 |
| 今日の動き、今日のコード | `main` の mblint の現在の動きである。コマンドラインとマーケットプレイスは実行して確かめた。Web ページはソースを読んだだけで、実行していない。 |
| 期待との違い | 今日の動きが Then と違うかどうかである。Web ページについては観測ではなく、読んだ結果である。 |
| main の試験 | 動きが変わると失敗する `main` の試験である。無ければ `none` とする。 |
| 下書きの試験 | 同じことを、開いているプルリクエストにあって `main` にまだ無い試験について書く。 |

仕様を根拠とし、違いがある行は欠陥である。期待を根拠とし、違いがある行は、mblint が何をすべきかという問いである。

## コマンドライン

コマンドは Windows 11 上のデバッグビルドで、手で壊したファイルを含む `crates/mblint/tests/data` の写しに対して動かした。仕様の行は `docs/spec/` にある。

| id | Given | When | Then（利用者の期待） | 根拠 | 今日の動き（観測） | 期待との違い | main の試験 | 下書きの試験 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CLI-01 | どの状態でも | 引数なしの `mblint` | 標準エラー出力に使い方が出て、終了ステータス 2 | spec: cli.md:27 | 終了ステータス 2、標準エラー出力に使い方 | いいえ | none | none |
| CLI-02 | どの状態でも | 未知のサブコマンド `mblint frob` | それを名指すエラー、終了ステータス 2 | spec: cli.md:27 | 終了ステータス 2、"unrecognized subcommand 'frob'" | いいえ | none | none |
| CLI-03 | どの状態でも | `--help`、`-h`、`help check`、`check --help` | 標準出力にヘルプ、終了ステータス 0 | 期待 | 終了ステータス 0、標準出力にヘルプ | いいえ | none | none |
| CLI-04 | どの状態でも | `--version` / `-V` | 標準出力にバージョン、終了ステータス 0 | 期待 | 終了ステータス 0、"mblint 0.1.0" | いいえ | none | none |
| CLI-05 | どの状態でも | パスなしの `check` / `lint` | 足りない引数を名指すエラー、終了ステータス 2 | spec: cli.md:27 | 終了ステータス 2、"required arguments … <RIG>/<BOARD>" | いいえ | check.rs::missing_rig_argument_exits_2（check のみ） | none |
| CLI-06 | どの状態でも | 知らないフラグ、`--json=true`、値のない `--data-root`、二つのパス | 標準エラー出力にエラー、終了ステータス 2、標準出力には何も出ない | spec: cli.md:27 | 終了ステータス 2、clap のエラー、標準出力は空 | いいえ | none | none |
| CLI-07 | どの状態でも | `--json` か `--data-root` を二度与える | 受け付ける（同じ意味）か、明確なエラーで終了ステータス 2 | 期待 | 終了ステータス 2、"cannot be used multiple times" | いいえ | none | none |
| CLI-08 | 正しいデータルート | フラグをパスの前か後に置く、またはパスの前に `--` を置く | 標準の順と同じ結果 | spec: cli.md:10 | 終了ステータス 0、同じレポート | いいえ | none | none |
| CLI-09 | 問題のない rig | `check`（テキスト） | `status: ok`、終了ステータス 0 | spec: cli.md:25,33 | 終了ステータス 0、"status: ok" | いいえ | check.rs::clean_rig_exits_0 | #75 text_report_carries_its_status |
| CLI-10 | 問題のない rig | `check --json` | JSON オブジェクト一つ、status ok、4 つのパスを実行、diagnostics と links は空、終了ステータス 0 | spec: cli.md:37-44 | 終了ステータス 0、文書どおりの JSON | いいえ | none（ok の rig の JSON） | none |
| CLI-11 | 警告だけの rig | `check` / `--json` | status warning、diagnostics と links、終了ステータス 0 | spec: cli.md:25 | 終了ステータス 0、BOTTLENECK の警告とリンク | いいえ | check.rs::rig_with_only_warnings_exits_0_with_its_json_report, ::text_report_carries_each_diagnostic_message | #75 text_report_carries_the_link_of_each_rated_device, text_report_writes_its_severity_before_each_message |
| CLI-12 | エラーのある rig | `check` / `--json` | status error、後のパスは not_run、終了ステータス 1 | spec: cli.md:26,42 | 終了ステータス 1、"not run: lanes, tunnels, throughput" | いいえ | check.rs::rig_with_an_error_exits_1 | #75 text_report_names_only_the_passes_after_the_one_that_found_the_error |
| CLI-13 | ボードに無いソケットに割り当てる rig | `check --json` | UNKNOWN_SOCKET エラー、終了ステータス 1 | spec: cli.md:57 | 終了ステータス 1、physical のエラー | いいえ | CLI では none | none |
| CLI-14 | rig ファイルが無い / 割り当てたデバイスが無い / rig が名指すボードが無い | `check`（`--json` の有無によらず） | 無いファイルの名前を標準エラー出力に出し、標準出力は空、終了ステータス 2 | spec: cli.md:27,29 | 終了ステータス 2、"mblint: <path>: cannot find the file"、標準出力は空 | いいえ | check.rs::unreadable_file_exits_2_naming_it_on_stderr_only（デバイスのみ） | none |
| CLI-15 | `..`、`./`、`\` を含むパス、絶対パス、ドライブ付きのパス、空のパス（引数か rig の中） | `check` / `lint` | 標準エラー出力がそのパスをデータルートの外へ出るものとして名指し、終了ステータス 2、何も読まない | spec: schema.md:162, cli.md:27 | 終了ステータス 2、"<path>: not a path of names under the data root" | いいえ | check.rs::path_leaving_the_data_root_exits_2_without_reading_it（rig の中のデバイス）; lint.rs::board_path_leaving_the_data_root_exits_2 | none |
| CLI-16 | パスがディレクトリを指す | `check` / `lint` | 標準エラー出力が、ファイルではなくディレクトリだと示し、終了ステータス 2 | 期待 | 終了ステータス 2、"Access is denied. (os error 5)" | はい | none | none |
| CLI-17 | 空のファイル | `check` / `lint` | 標準エラー出力がファイルと足りないフィールドを名指し、終了ステータス 2 | spec: cli.md:27 | 終了ステータス 2、"missing field `schema_version`" | いいえ | none | none |
| CLI-18 | 解釈できない TOML | `check` / `lint` | 標準エラー出力がファイルと行を名指し、終了ステータス 2 | spec: cli.md:27 | 終了ステータス 2、"TOML parse error at line 2…" | いいえ | none | none |
| CLI-19 | 解釈できるがスキーマに反する TOML（型の誤り、足りないフィールド、`check` に渡したボード、`lint` に渡した rig かデバイス、`board` が rig である rig） | `check` / `lint` | 標準エラー出力がファイルとフィールドを名指し、終了ステータス 2 | spec: cli.md:27 | 終了ステータス 2、"invalid type…" / "missing field `name`/`vendor`" | いいえ | none | none |
| CLI-20 | `schema_version = "1.0.0"` か `"9.9.9"` のファイル（古い設定か新しい設定） | `check` / `lint` | スキーマ 2.0.0 に従わないとして断られ、終了ステータス 2 | spec: schema.md:5, cli.md:27（含意で、明記はない） | 終了ステータス 0、`status: ok` / ok の JSON 全体 | はい | none | none |
| CLI-21 | 一覧に無いトップレベルのフィールドを持つ rig | `check` | フィールドは無視され、通常のレポート | spec: schema.md:7 | 終了ステータス 0、ok | いいえ | none | none |
| CLI-22 | 正しい UTF-8 でないファイル | `check` / `lint` | ファイル名と、UTF-8 でないことを標準エラー出力に出し、終了ステータス 2 | spec: cli.md:27 | 終了ステータス 2、"stream did not contain valid UTF-8" | いいえ | none | none |
| CLI-23 | UTF-8 の BOM か CRLF の改行を持つファイル | `check` | ほかのファイルと同じように読まれる | 期待 | 終了ステータス 0、ok | いいえ | none | none |
| CLI-24 | rig の読み取り権限が拒否されている（icacls deny R） | `check` | 標準エラー出力がファイルと権限の問題を名指し、終了ステータス 2 | spec: cli.md:27,29 | 終了ステータス 2、"rigs/locked.toml: Access is denied" | いいえ | none | none |
| CLI-25 | `--data-root` が存在しないか、ファイルである | `check` | データルートが無いことを標準エラー出力に出し、終了ステータス 2 | 期待 | 終了ステータス 2、"rigs/ok.toml: The system cannot find the path specified"（ルートではなく rig を名指す） | はい | none | none |
| CLI-26 | `--data-root` なしで、現在のディレクトリがデータルート | `check` / `lint` | 現在のディレクトリが使われ、終了ステータス 0 | spec: cli.md:16,86 | 終了ステータス 0、ok | いいえ | none | #81 check_reads_the_current_directory_when_no_data_root_is_given, lint_reads_the_current_directory_when_no_data_root_is_given |
| CLI-27 | `--data-root` なしで、現在のディレクトリがデータルートでない | `check rigs/ok.toml` | 標準エラー出力が見つからないファイルを名指し、終了ステータス 2 | spec: cli.md:16,29 | 終了ステータス 2、"cannot find the path specified" | いいえ | none | none |
| CLI-28 | 相対パスの `--data-root` | `check` | 現在のディレクトリから解決される | 期待 | 終了ステータス 0、ok | いいえ | none | none |
| CLI-29 | 問題のないボード | `lint` / `--json` | status ok、diagnostics は空、終了ステータス 0 | spec: cli.md:89-93 | 終了ステータス 0、`{"status":"ok","diagnostics":[]}` | いいえ | lint.rs::clean_board_exits_0_with_an_ok_report | #75 (lint) text_report_carries_its_status |
| CLI-30 | lint エラーのあるボード | `lint` / `--json` | コードとフィールドを持つエラーの診断、終了ステータス 1 | spec: cli.md:89,93-98 | 終了ステータス 1、node と parent を持つ UNKNOWN_PARENT | いいえ | lint.rs::board_with_a_lint_error_exits_1_naming_its_code, ::text_report_carries_each_diagnostic_message | #75 (lint) text_report_writes_its_severity_before_each_message |
| CLI-31 | ボードファイルが無い | `lint --json` | 標準エラー出力がそれを名指し、標準出力は空、終了ステータス 2 | spec: cli.md:29,89 | 終了ステータス 2、標準出力は空 | いいえ | none | #81 lint_of_an_unreadable_board_exits_2_naming_it_on_stderr_only |
| CLI-32 | 同じ入力 | `check --json` を二度実行する | バイト単位で同じ出力 | spec: prd.md:7 ("deterministically") | 同じ | いいえ | none | none |
| CLI-33 | 標準出力を読む側が途中で閉じる（例 `\| head`） | `check --json` | 静かに終了する（または一行のエラーで終了する）、クラッシュしない | 期待 | 終了ステータス 101、標準エラー出力に Rust の panic "failed printing to stdout: The pipe is being closed" | はい | none | none |

観測していないもの：正しい UTF-8 でないパスの引数と、POSIX のシステムで読み取り権限の無いファイル。

## Web シミュレーター

この表の行はどれも実行していない。`spec:<line>` は `docs/spec/web.md` の行、`prd:<line>` は `docs/prd.md` の行である。コードの行は `web/src/` の下にある。

| id | Given | When | Then（利用者の期待） | 根拠 | 今日のコード（読んだだけで、動かしていない） | 期待との違い（読んだ結果） | main の試験 | 下書きの試験 |
|---|---|---|---|---|---|---|---|---|
| WEB-01 | 初めての訪問、何も保存されていない、Wasm の読み込みが成功する | 利用者がページを開き、何もしない | 最初のボードが空の rig とそのレポートとともに、システムのテーマ、既定の幅のサイドバー、すべての一覧を開いた状態で表示される | spec:109, 173, 153 | main.ts:522-526 の既定値。main.ts:92 が最初のボードを選ぶ。render が空の rig を評価する | いいえ | none | #63 theme.e2e :: the page opens in the system's theme… |
| WEB-02 | Wasm モジュールを読み込めない（古いブラウザ、404、CSP） | 利用者がページを開く | シミュレーターを起動できなかったとページに表示される | 期待 | main.ts:777 の `await init()` が reject し、それを捕まえるものは無い。一覧は "Loading…" のまま、メッセージは出ない | はい | none | none |
| WEB-03 | どのページでも | 利用者が読み込みの操作で .toml ファイルを選ぶ | 各ボードが加わって選ばれ、各デバイスがパーツに加わり、各 rig が加わって適用される。不正なファイルはそれぞれ名前を添えて知らされる | spec:92-99 | main.ts:646, 192-228 add(): ボード→選択、rig→applyRig、不正→知らせ | いいえ | publish-steps.e2e :: loading a rig offers the steps…（rig のみ） | none |
| WEB-04 | どのページでも | 利用者がページのどこかに .toml ファイルをドロップする | WEB-03 と同じ結果 | spec:92, prd:441 | main.ts:632-640 drop → load() | いいえ | none | none |
| WEB-05 | どのページでも | 利用者が（ファイルではなく）フォルダーをドロップする | フォルダーの TOML ファイルが読み込まれるか、フォルダーは受け付けないとページに表示される | 期待 | main.ts:192-199 がフォルダーの項目の `file.text()` を読む。ディレクトリの読み取りは reject し、`Promise.all` が処理されずに reject する。知らせは無く、何も読み込まない | 判断できない（おそらく はい：何も示さない） | none | none |
| WEB-06 | ファイル選択が開いている | 利用者がフォルダーを選ぶ / 取り消す | 取り消しは何も変えない | 期待 | index.html:24 `accept=".toml" multiple`、フォルダーは選べない。取り消すと change が起きないか一覧が空 → main.ts:200 が戻る | いいえ | none | none |
| WEB-07 | どのページでも | 利用者が名前に `/`、`\`、`.`、`..` を持つファイルを読み込む | 加えられず、そのことがページに表示される | spec:90 | load.ts:7-9, main.ts:194,201 の知らせ | いいえ | load.test :: refuses a name that leaves its folder…（ヘルパーのみ） | none |
| WEB-08 | ファイル `local/x.toml` が読み込まれている（編集されているかもしれない） | 利用者が別の `x.toml` を読み込む | 前のものが置き換えられる | spec:90 | load.ts:12-14 が置き換える。前の編集は何も示さずに失われる | いいえ（仕様どおりデータを置き換え、警告は無い） | load.test :: adds each loaded file under local/… replacing one of the same name | none |
| WEB-09 | どのページでも | 利用者が一度の選択かドロップで同じ名前のファイルを二つ読み込む | 一つが残り、どれが残ったか、または名前が重なったことが知らされる | 期待 | load.ts:13 が何も示さずに後のものを残す。add() は二つの名前を順に処理し、残ったものをカタログに二度加える（main.ts:213） | 判断できない | none | none |
| WEB-10 | どのページでも | 利用者が解釈できないファイル、またはボードでもデバイスでも rig でもないファイルを読み込む | メッセージがファイルと理由を名指し、ほかは何も変わらない | spec:99 | main.ts:215-216 の知らせ `name: message` | いいえ | publish-steps.e2e :: loading a file that is not a rig offers no steps（一部） | none |
| WEB-11 | どのページでも | 利用者が読み込まれていないデバイスを名指す rig を読み込む | rig はそのデバイスを除いて適用され、無いパスが名指される | spec:113 | main.ts:247-257, load.ts:22-41 | いいえ | load.test :: names each path neither files nor the loaded files supply | none |
| WEB-12 | どのページでも | 利用者が、読み込まれていないボードを指す rig を読み込む | 無いボードが名指され、rig はほかのボードに載せられない | spec:113 + 期待 | load.ts:34 は解決できないボードを残す。main.ts:91-92 は何も示さずに最初のボードに戻り、解決できた割り当てをそこに残す | 一部：無いボードは名指される。最初のボードへの移動は仕様に無い | none | none |
| WEB-13 | どのページでも | 利用者が rig を一つ / 二つ同時に読み込む | 公開の案内は一度だけ表示される | spec:101 | main.ts:225 | いいえ | publish-steps.e2e :: loading a rig offers…; loading two rigs at once offers the steps once | none |
| WEB-14 | ローカルのファイルを読み込み、それで rig を組み、エディタで編集した | 利用者がページを再読み込みする | 読み込んだファイルと rig が残る（「ブラウザの中に置く」）か、失われると警告される | spec:90 と spec:119（曖昧） | 何も保存しない（ファイルはメモリにだけある、main.ts:41）。beforeunload の警告は無い。再読み込み後はデータの最初のボードと空の rig | 判断できない（仕様が曖昧。利用者は何も示されずに作業を失う） | none | none |
| WEB-15 | どのページでも | 利用者が GitHub のダイアログを開き、github でないアドレスを与える | 求めるアドレスの形が知らされる | spec:103 | main.ts:693-696 のメッセージ | いいえ | github.test :: refuses an address that is not a repository on github.com | #77 :: refuses an address with a segment that is . or .. |
| WEB-16 | TOML ファイルを持つ公開リポジトリ | 利用者が `https://github.com/o/r` か `/tree/ref/path` を読み込む | ファイルが github/o/r/ の下に加わる。rig が一つなら適用され、そうでなければ適用されない。アドレスは履歴の項目を加えずに更新される | spec:103,105 | main.ts:686-731, github.ts:73-107 | いいえ | github.test :: takes every TOML file…; share-link.e2e :: loading a folder by the control names it… | none |
| WEB-17 | リポジトリが存在しないか非公開（404） | 利用者がそれを読み込む | アドレスが公開リポジトリを指さないと知らされ、何も加わらない | spec:103 | github.ts:64 | いいえ | github.test :: refuses a repository GitHub does not show… | none |
| WEB-18 | リポジトリはあるが、`/tree/<ref>` のブランチかタグが無い | 利用者がそれを読み込む | ref（ブランチかタグ）が見つからないと知らされる | 期待 | 一覧の 404 → github.ts:64 "The address names no public repository."（事実と違う：リポジトリは公開されている） | はい | none | none |
| WEB-19 | GitHub のレート制限（403 か 429 で remaining 0） | 利用者がフォルダーを読み込む | 問い合わせすぎて GitHub が断ったと知らされ、何も加わらない | spec:103 | github.ts:61-62 | いいえ | github.test :: refuses when GitHub says the page asked too often | #71 :: refuses with the same words when GitHub answers 429 without the rate limit header |
| WEB-20 | レートのヘッダーの無い GitHub の 403（二次制限）、または 500 | 利用者がフォルダーを読み込む | フォルダーが無いのではなく、GitHub が断った / 失敗したと知らされる | 期待 | github.ts:65 "GitHub answered 403/500." | いいえ | none | #71 :: refuses with the status when GitHub answers any other failure |
| WEB-21 | ネットワークが無い / CORS の失敗 | 利用者がフォルダーを読み込む | GitHub に届かないと知らされ、何も加わらない | 期待 | main.ts:728-729 の catch → "GitHub could not be reached." | いいえ | none | #92 github-unreachable.e2e :: a folder GitHub cannot be asked for is reported as GitHub being out of reach |
| WEB-22 | ネットワークは正常だが、ファイルを加える処理がページの中で例外を投げる（カタログか描画のエラー） | 利用者がフォルダーを読み込む | ファイルで何が失敗したかが知らされる | 期待 | main.ts:721-729 の一つの catch が addRepository も覆う → "GitHub could not be reached" と知らせる | 判断できない | none | none |
| WEB-23 | TOML が 0 / 200 より多い / 一覧が途中で切れたフォルダー | 利用者がそれを読み込む | そのことが知らされ、何も加わらない | spec:103 | github.ts:91-92 | いいえ | github.test :: refuses a repository … without TOML files or with too many | #71 :: refuses a listing GitHub cut short… |
| WEB-24 | 生のファイルの一つの取得が失敗する | 利用者がフォルダーを読み込む | 何も加わらず、理由が知らされる | spec:103（文言は期待） | github.ts:100-101 が読み込み全体を断る。raw の 404 は "names no public repository" と言う | 判断できない（一つのファイルが無いときの文言は事実と違う） | none | #71 :: takes no file when GitHub refuses one of them |
| WEB-25 | フォルダーが 1 MiB より長いファイルか、`\ : ctrl` を含むパスを持つ | 利用者がそれを読み込む | そのファイルは飛ばされ、名指される | spec:103 | github.ts:93-97,113-117; main.ts:237 | いいえ | github.test :: leaves out a file whose path could escape… | none |
| WEB-26 | リポジトリ A のフォルダーを読み込み、そのファイルを開いて保存も書き出しもしていない編集がある | 利用者が A のフォルダーをもう一度読み込む | フォルダーが A のファイルを置き換える（仕様）。利用者は編集が消えると警告されることを期待する | spec:103 + 期待 | withRepository が置き換える。main.ts:242 が新しい文字列でエディタを開き直し、編集は警告なしに消える | 仕様では いいえ（警告なしのデータ損失） | github.test :: replaces the files loaded from the same repository before… | none |
| WEB-27 | リポジトリ A のフォルダーを読み込んでいる | 利用者がリポジトリ B のフォルダーを読み込む | B が加わり、A は残り、アドレスは B を指す | spec:103,105 | github.ts:54-56 がほかのルートを残す。main.ts:724 がリンクを置き換える | いいえ | github.test :: replaces … keeping every other | none |
| WEB-28 | ダイアログから GitHub の読み込みが進行中 | 利用者がもう一度送信する / ダイアログを閉じて開き直す | 二度目の読み込みは始まらないか、後の要求が優先される | 期待 | ボタンは無効になる main.ts:699。閉じても読み込みは続き、終わると閉じた後でもファイルが加わる | いいえ | none | none |
| WEB-29 | `?github=…` でページを開いて読み込み中に、利用者がダイアログの読み込みを始める | 両方が終わる | 後に始めた読み込みがページに表示される | 期待 | 読み込みの順序を守る処理は無い。最後に終わった方が `link` と知らせを設定する（main.ts:720-750） | 判断できない | none | none |
| WEB-30 | 正しいアドレス `?github=o/r&rig=p` | 利用者がそれを開く | フォルダーが読み込まれ、その rig が適用される | spec:105 | main.ts:734-751 | いいえ | share-link.e2e :: an address naming a folder and one of its rigs… | none |
| WEB-31 | `rig=` がどの rig も指さない / `github=` が読めない / フォルダーが断られる | 利用者がそれを開く | そのことが知らされ、ページは github が無いときと同じように開く | spec:105 | main.ts:737-748 | いいえ | share-link.e2e :: an address naming no rig of the folder… | none |
| WEB-32 | アドレスでフォルダーを読み込んでいる | 利用者がフォルダーの rig を適用する / 別のボードを選ぶ / rig を空にする / ほかからの rig を適用する | 履歴の項目を加えずに、アドレスに `rig` が加わる / アドレスから `rig` が消える | spec:105 | main.ts:249-251, 263, 668, 713-717 | いいえ | share-link.e2e :: applying a rig of the folder…; applying a rig from elsewhere… | none |
| WEB-33 | ページがアドレスを変えた | 利用者が戻る / 進むを押す | ページを離れ、開く前に戻る（余分な項目は無い） | spec:105 | replaceState だけで、popstate のハンドラは無い | いいえ | share-link.e2e :: …without a new history entry | none |
| WEB-34 | ボードが表示されている | 利用者が別のボードをクリックする | ボードが選ばれ、rig は空になり、知らせは消え、エディタの rig は書き換えられる | spec:109,123 | main.ts:260-269 | いいえ | none | none |
| WEB-35 | ボードが表示されている | 利用者が選んでいるボードをクリックする | 何も変わらない | 期待 | main.ts:261 | いいえ | none | none |
| WEB-36 | パーツが一覧にある | 利用者がパーツをクリックし、印の付いたソケットをクリックする | パーツが装着される。印はそのカテゴリのソケットにだけ付く | spec:111 | main.ts:603-610, install | いいえ | rig.test :: takes a device whose socket category is the socket's（ヘルパー） | none |
| WEB-37 | パーツを選んでいる | 利用者がそのパーツをもう一度 / 合わないソケットをクリックする | 選択が外れる / 何も起きない | spec:111 | main.ts:605; 610 は `.target` を求める | いいえ | none | none |
| WEB-38 | パーツをドラッグしている | 利用者が合うソケット / ほかの場所にドロップする | 装着される / 無視される | spec:111 | main.ts:613-644 | いいえ | rig-editor.e2e :: dragging a part onto a socket writes it… | none |
| WEB-39 | ソケットが埋まっている | 利用者が同じソケットに別のパーツを割り当てる | デバイスが置き換えられる | spec:111 | main.ts:156 | いいえ | none | none |
| WEB-40 | ソケットが埋まっている | 利用者が外す操作をクリックする | デバイスが外される | spec:111 | main.ts:544-552 | いいえ | none | none |
| WEB-41 | 割り当てのある rig を組んでいる | 利用者が Clear をクリックする | 割り当ては空になり、エディタの rig は書き換えられ、アドレスから `rig` が除かれる | spec:105,123 | main.ts:666-673 | いいえ | rig-editor.e2e :: clearing the rig empties the bindings… | none |
| WEB-42 | rig が一覧にある | 利用者が rig をクリックする | そのボードが選ばれ、割り当てが装着され、rig に印が付く | spec:113 | main.ts:595-602 | いいえ | none | none |
| WEB-43 | エディタでファイルを開いていて、最後の打鍵から 250 ms 経っていない | 利用者が一覧の rig をクリックする | クリックがその rig を適用する | 期待 | data-rig のクリックは settleEdit しない。保留中のタイマーが後で編集を取り込み、開いているのが rig ならそれを適用し直して選択を上書きする（main.ts:311-331, 595-602） | 判断できない | none | none |
| WEB-44 | 一覧のどの項目でも | 利用者がその編集の操作をクリックする / もう一度クリックする | エディタでファイルが開く / 閉じる | spec:119 | main.ts:564-567, 283-300 | いいえ | rig-editor.e2e :: opening a rig in the editor applies it | none |
| WEB-45 | エディタが開いていて、打鍵から 250 ms 経っていない | 利用者が別のファイルを開くか、エディタを閉じる | 最後の打鍵が残る | 期待 | openEditor は保留中のタイマーを、編集を取り込まずに消す（main.ts:287-288）。最後の打鍵は何も示さずに捨てられる | はい | none | none |
| WEB-46 | エディタが開いている | 利用者が読める文字列を打つ | 間を置いて取り込まれ、評価し直される。rig なら適用される | spec:119,123 | main.ts:311-331 | いいえ | editor.test :: replaces the file…; rig-editor.e2e :: an edit to the rig open in the editor applies it | none |
| WEB-47 | エディタが開いている | 利用者が読めない文字列か 1 MiB より長い文字列を打つ | 取り込まれず、理由と行が表示され、トーナメント表は最後のものを保つ | spec:119,121 | main.ts:321-323 | いいえ | editor.test :: refuses a text the catalog cannot read…; refuses a text longer than 1 MiB | none |
| WEB-48 | エディタに、取り込まれなかった文字列がある | 利用者が Download をクリックする | 表示中の文字列がダウンロードされるか、取り込まれていないと知らされる | 期待（spec:119 はファイルと言う） | main.ts:660-664 は最後に取り込んだ文字列をダウンロードする。断られたことは表示される | 判断できない | editor.test :: names the download after the last segment | none |
| WEB-49 | rig をエディタで開いている | 利用者がパーツを置く / 外す / ボードを選ぶ | rebind で rig の文字列に書き込まれ、コメントは残る | spec:123 | main.ts:173-182 | いいえ | rig-editor.e2e :: placing a part writes it into the rig… keeping a comment | #74（rebind-adapter-tests、Web の試験名は見つからない） |
| WEB-50 | エディタで編集した | 利用者が再読み込みする | 編集は失われる（仕様：ページを開いている間だけ残る） | spec:119 | 保存しない | いいえ（何も示さずに失われる） | none | none |
| WEB-51 | どの状態でも | 利用者が board/card/m2/adapter/display を作る | 新しいファイル `local/new-<kind>[-n].toml` が加わって開き、ほかのファイルを置き換えない | spec:127 | main.ts:553-562; templates.ts:103-107 | いいえ | templates.test :: numbers the name from 2…; accordion.e2e :: controls that create a file neither collapse… | none |
| WEB-52 | ボードが無い / ボードを選んでいる | 利用者が新しい rig をクリックする | 無効 / rig が作られ、適用され、印が付き、開く | spec:129 | main.ts:93, 557-558 | いいえ | templates.test :: is the rig being built…; publish-steps.e2e :: creating a new rig offers no steps | none |
| WEB-53 | rig を組んでいる | 利用者が書き出す | rig とそれが名指す各ファイルを持つ zip アーカイブ。案内は一度だけ表示される | spec:101,115 | main.ts:650-657; export.ts:10-23 | いいえ | export.test :: keeps data paths and places loaded files…; publish-steps.e2e :: exporting… | none |
| WEB-54 | エディタの打鍵から 250 ms 経っていない | 利用者が Export をクリックする | 書き出しに打った内容が入る | 期待 | export のハンドラは settleEdit しない（main.ts:650-657）。最後の編集は抜ける | はい | none | none |
| WEB-55 | 読み込んだ `local/x.toml` のデバイスと、同梱の `devices/x.toml` が両方割り当てられている | 利用者が書き出す | 両方のファイルがアーカイブに入り、それぞれ rig に名指される | 期待（spec:115 は対応を与えるが、衝突には触れない） | export.ts:13-15 が両方を `devices/x.toml` に置く。一方がもう一方を上書きし、rig は両方のソケットに一つのファイルを名指す | はい（今日ページが同梱するファイルにそのパスのものは無い） | none | none |
| WEB-56 | ボードが無い（すべてのボードが読めないときだけ） | 利用者が Export をクリックする | 書き出すものが無いと知らされる | 期待 | main.ts:651 は何も示さずに戻る | 判断できない | none | none |
| WEB-57 | どの状態でも | 利用者が一覧の見出しをクリックする | 一覧が畳まれる / 開き、記憶される | spec:155 | main.ts:569-576 | いいえ | accordion.e2e :: the … heading collapses…; the browser remembers which lists are open | #92 :: remembers the boards and the parts folded, each by itself |
| WEB-58 | どの状態でも | 利用者がサイドバーの下端の操作 / アイコンをクリックする | 畳まれる / 開き、記憶され、ポインターが上にあっても畳んだまま保たれる | spec:159,161 | main.ts:577-589 | いいえ | sidebars.e2e :: an icon of a collapsed…; …stays collapsed under the pointer… | none |
| WEB-59 | 何も保存されていない | 利用者がサイドバーの内側の縁をドラッグする | 描かれた幅（230/280）から始まり、180–480 の間で記憶される | spec:153 | main.ts:386-408。既定値は CSS と同じ（styles.css:212-213） | いいえ | resize.test :: keeps the width between the limits | #63 widths.e2e :: dragging the handle… remembers the width |
| WEB-60 | localStorage が拒否される | 利用者がサイドバーの内側の縁をドラッグするか矢印キーを押す | 幅はドラッグに従う / 押すたびに 16 px 動く（記憶されないだけ） | 期待 | ドラッグとキーは `readPref` から始まる（main.ts:388,413）→ 常に既定値。矢印キーでは幅が既定値±16 から動かず、二度目のドラッグでは既定値に戻る | はい | none | none |
| WEB-61 | 幅が保存されている | 利用者が縁をダブルクリックする | 初めの幅に戻り、保存は消える | spec:153 | main.ts:416-419 | いいえ | none | #63 widths.e2e :: a double click … restores its width |
| WEB-62 | 保存された幅 / 高さ / フラグ / テーマが壊れているか古い形 | 利用者がページを開く | 何も示さずに既定値が使われる | 期待 | prefs.ts:20-24, resize.ts:14-17,39-48, theme.ts:11-14 | いいえ | prefs.test :: reads a stored flag, else the fallback; resize.test :: reads a stored width…; reads as many stored positive heights… | none |
| WEB-63 | localStorage が拒否される（読み書きが例外を投げる） | 利用者がページを開いて使う | 既定値で動き、何も記憶されない | 期待 | prefs.ts の try/catch | いいえ | none | none |
| WEB-64 | 広いウィンドウ | 利用者がすき間をドラッグ / 矢印キー / ダブルクリックする | 高さが動き（80 px 以上）、記憶され、戻る | spec:157 | main.ts:464-498 | いいえ | panes.e2e :: dragging a border…; arrow keys…; double click… | none |
| WEB-65 | 狭いウィンドウ（1100 px 以下） | 利用者がすき間を動かそうとする | すき間は動かない | spec:157,165 | styles.css:698-701 が隠す | いいえ | panes.e2e :: the borders do not move on a narrow screen | #84 :: the borders are hidden on a narrow screen |
| WEB-66 | どの状態でも | 利用者がテーマの切り替えをクリックする / 設定でテーマを選ぶ | 円が広がってテーマが切り替わり（動きを減らす設定では即座に）、記憶される | spec:173 | main.ts:501-520, 771-775 | いいえ | theme.test :: toggles… | #63 theme.e2e :: …switches it and keeps it after a reload; the settings show the theme chosen… |
| WEB-67 | テーマが "system" | OS がダーク / ライトを切り替える | ページが従う | spec:173 | main.ts:537-539 | いいえ | none | #63 theme.e2e :: choosing System follows the system again |
| WEB-68 | どの状態でも | 利用者が "show names" を切り替える | ヘッダーの操作の名前が表示され、記憶される | spec:173 | main.ts:774 | いいえ | none | #63 theme.e2e :: the settings' checkbox shows the names… |
| WEB-69 | 設定 / GitHub / 公開のダイアログが開いている | 利用者が Escape を押すか、背景か閉じるボタンをクリックする | ダイアログが閉じる | 期待 | ネイティブの Escape。背景 main.ts:682-684,758-760,768-770。閉じる main.ts:685 | いいえ | none | #63 dialogs.e2e :: a click outside the … dialog closes it… |
| WEB-70 | 公開の案内を持つ知らせ | 利用者がそれをクリックする | 公開のダイアログに手順とマーケットプレイスへのリンクが並ぶ | spec:101 | main.ts:755-757 | いいえ | publish-steps.e2e :: loading a rig offers the steps… which a dialog lists | none |
| WEB-71 | 読み込んだファイルの名前がマークアップを持つ | ページがそれを描く | 文字列として描かれる | spec:90 | main.ts/view.ts の escape() | いいえ | escape.test :: writes each character… | #73 view.test …; #68 markup.e2e :: names in loaded files are drawn as text |

## マーケットプレイス

Worker の `handle` を、キー値ストアと GitHub の代わりを用意して vitest で呼んだ。`S:<line>` は `docs/spec/marketplace.md` の行である。

| id | Given | When | Then（利用者の期待） | 根拠 | 今日の動き（観測） | 期待との違い | main の試験 | 下書きの試験 |
|---|---|---|---|---|---|---|---|---|
| MKT-01 | 何も保持していない。GitHub が答える | GET / | トピックの付いたリポジトリが、スター数の多い順に、名前、説明、スター数、最後に push された日付、GitHub へのリンク、"Open in the simulator" とともに並ぶ。 | S:9-13 | 200、スター数順の一覧、すべてのフィールドを表示。答えを保持する。 | いいえ | worker.test::answers the page as HTML, listing what GitHub found, and keeps GitHub's answer; listing.test::orders the repositories by their stars, most first; page.test::shows each repository with a link to it on GitHub and a link opening it in the simulator | #85 page.test::shows each repository's stars |
| MKT-02 | 保持してから 1 時間たっていない答え | GET / か再読み込み | 保持した一覧が GitHub に問い合わせずに、古さの知らせなしに表示される。 | S:15, S:34 | 200、保持した一覧。GitHub に問い合わせず、何も put しない。 | いいえ | answer.test::serves the kept answer without asking GitHub while it is younger than an hour | #85/#76 worker.test::serves what it kept…within the hour / lists what the store keeps while it is younger than an hour… |
| MKT-03 | 保持してから 1 時間以上たった答え。GitHub が答える | GET /（1 時間後の訪問） | GitHub の今の一覧が表示され、保持される。古さの知らせは無い。 | S:15, S:34 | 200、新しい一覧、保持する。 | いいえ | answer.test::asks GitHub and keeps its answer once the kept answer is an hour old | none |
| MKT-04 | 古い保持した答え。GitHub に届かない、403 / レート制限、5xx、JSON でない 200、または後のページの失敗 | GET / | 最後に保持した一覧がその古さとともに表示される。 | S:34 | 200、"This list was taken from GitHub N hours ago." 付きの保持した一覧 | いいえ | answer.test::serves the last kept answer, with when it was taken, when GitHub cannot be reached; page.test::says how old the answer is when it is an hour old or older | none |
| MKT-05 | 何も保持していない。GitHub に届かない、403 / レート制限、5xx、JSON でない 200 | GET / | GitHub に届かないので後で試すようページに表示される。 | S:34 | 503、"GitHub cannot be reached; try again later." | いいえ | answer.test::says GitHub cannot be reached when nothing is kept…; page.test::says GitHub cannot be reached and to try again later | #85/#76 worker.test::answers 503 when GitHub cannot be reached and nothing is kept |
| MKT-06 | KV の読み取りが失敗する | GET / | GitHub に問い合わせずに、混雑しているので後で試すようページに表示される。 | S:34 | 503、"The marketplace is busy; try again later."。GitHub に問い合わせない。 | いいえ | worker.test::answers 503 when the marketplace is busy; answer.test::is busy without asking GitHub when the kept answer cannot be read | #64 worker.test::answers 503 when the marketplace is busy（文の確認を加える） |
| MKT-07 | 保持した値が JSON でない（壊れている） | GET /、その後のすべての訪問 | マーケットプレイスが GitHub に問い合わせて立ち直るか、少なくとも後で試せば実際に使えるようになる。 | 期待、S:34 に反する | すべての訪問で永久に 503 "busy; try again later"。GitHub に問い合わせないので、値は置き換わらない。 | はい（仕様 S:34 がこの動きを求めている） | none | none |
| MKT-08 | 保持した値は解釈できるが古い形（`found` が無い）で、1 時間より新しい | GET / | 一覧が新しく取得されるか、混雑の知らせが表示される。 | 期待 | `handle` が "Cannot read properties of undefined (reading 'filter')" を投げる → 最大 1 時間、ランタイムの 500 エラーページ。 | はい（Worker が書いたことがあるのは一つの形だけ） | none | none |
| MKT-09 | 保持した値が古い形で、新しい `at` が無い（または JSON の `null`） | GET / | GitHub に問い合わせ、一覧が表示される。 | 期待 | 200、GitHub に問い合わせ、新しい一覧を保持する。 | いいえ | none | none |
| MKT-10 | GitHub がリポジトリ 0 件と答える（何も保持していないか、古いものを保持） | GET / | まだ rig が並んでいないとページに表示され、"Publish your rig" を指す。 | 期待 | 200、文の無い空の一覧。公開の手順が続く。 | はい | none | none |
| MKT-11 | 文で絞り込むと何も残らない | GET /?q=zzz（入力欄を送信する） | 文に合うリポジトリが無いとページに表示され、文は入力欄に残る。 | 期待 | 200、空の一覧、知らせる文は無い。検索の文字は入力欄に残る。 | はい | none（page.test::shows only the repositories the text narrows to… は合う場合を固定する） | none |
| MKT-12 | 一覧がある | 大文字と小文字を問わない GET /?q=TEXT | owner/repo か説明が大文字と小文字を無視して TEXT を含むリポジトリだけが表示され、文は入力欄に残る。 | S:13 | 200、絞り込まれ、大文字と小文字は無視される。 | いいえ | listing.test::keeps the repositories whose name/description contains the text, ignoring case; worker.test::narrows the list by the text in the address's q; page.test::shows only the repositories the text narrows to, and keeps the text in the field | #85 listing.test::does not match text that runs from the end of a name into its description |
| MKT-13 | 一覧がある | GET /?q=（空）か、関係の無いパラメーター付き（?utm=1） | すべてのリポジトリが表示される。 | 期待 | 200、一覧全体。 | いいえ | listing.test::keeps every repository for empty text | none |
| MKT-14 | 一覧がある | GET /?q=a&q=zzz（q の繰り返し） | エラーなしに、どちらか一方で一覧が絞り込まれる。 | 期待 | 200、最初の q で絞り込まれる。 | いいえ | none | none |
| MKT-15 | 誤った入力：q が `"` `<` `>` を持つ | GET /?q="><x | 文は打ったとおり入力欄に残り、何も注入されない。 | 期待 | 200、入力欄の中でエスケープされる。空の一覧。 | いいえ | none | #85 page.test::keeps text holding a quote and markup in the field as the characters it holds |
| MKT-16 | リポジトリの名前か説明が HTML を持つ | GET / | 持つ文字のとおりに表示され、マークアップとしては扱われない。 | S:30（見た目）、期待 | 200、エスケープされる（`&#60;script&#62;`）。 | いいえ | page.test::shows text from GitHub as text, never as HTML | #85 page.test::shows a description holding markup and a reference as the characters it holds |
| MKT-17 | リポジトリが除外リストにある（大文字と小文字を問わない） | GET / | 表示されない。 | S:9 | 絞り込みは動く（今日 EXCLUDED は空なので、本番で除かれるリポジトリは無い）。 | いいえ | listing.test::leaves out the repositories the excluded list names, ignoring case | #85 listing.test::leaves out a repository whose name on GitHub has capitals…; page.test::leaves out a repository the excluded names hold |
| MKT-18 | 説明の無いリポジトリ | GET / | 空の説明で表示される。 | 期待 | 200、空の `<p>`。 | いいえ | listing.test::shows a repository without a description with an empty one | none |
| MKT-19 | 10 ページ（1000 件）より多い結果 | GET / | すべてのリポジトリが表示されるか、一覧が切れているとページに表示される。 | 期待（GitHub の検索は最大 1000 件を返す） | 200、ちょうど 10 ページ（1000 件）を問い合わせて並べる。ほかにもあるという知らせは無い。 | はい | search.test::reads page after page until one is not full | #72 search.test::stops after the tenth page, the last GitHub's search serves, even when it is full |
| MKT-20 | 環境にトークンが無い | GET /、何も保持していない | マーケットプレイスが今は rig を並べられないとページに表示される。 | 期待 | `Bearer undefined` を送る。GitHub の 401 で "GitHub cannot be reached; try again later." を示す（MKT-05 の経路。推論で、本物の 401 では動かしていない）。 | はい | none | #85 worker.test::asks GitHub signed in with the environment's token |
| MKT-21 | KV の put が失敗する | GET / | 新しい一覧はそれでも表示される。 | 期待 | 200、一覧を表示。次の訪問でまた GitHub に問い合わせる。 | いいえ | answer.test::serves GitHub's answer even when it cannot be kept | none |
| MKT-22 | どの状態でも | GET /privacy | GitHub にも KV にも問い合わせずに、プライバシーのページが表示される。 | S:30 | 200 の HTML のプライバシーのページ。何も問い合わせない。 | いいえ | worker.test::answers its privacy page at /privacy without asking GitHub or the store; page.test::says, citing Cloudflare… | #85 page.test::is titled as the marketplace's privacy page and links back to the marketplace |
| MKT-23 | どの状態でも | GET /privacy/（末尾のスラッシュ） | プライバシーのページが表示されるか、/privacy へリダイレクトされる。 | 期待 | 404 のプレーンテキスト "Not found"。 | はい | none | none |
| MKT-24 | どの状態でも | GET /favicon.ico, /robots.txt, /index.html, //, /x | GitHub にも KV にも触れずに Not found。 | 期待 | 404 のプレーンテキスト "Not found"、戻るリンクは無い。 | いいえ | worker.test::answers 404 for any other path | none |
| MKT-25 | どの状態でも | POST / か POST /privacy（または PUT、DELETE） | メソッドは断られ（405）、何も取得も保持もされない。 | 期待 | GET として扱う：200 のページ。/ では時期が来ていれば GitHub に問い合わせ、KV に書く。 | はい | none | none |
| MKT-26 | どの状態でも | HEAD / | GET と同じヘッダー、本文は無い。 | 期待 | handle は GET として答える（200、時期が来ていれば GitHub に問い合わせる）。ランタイムが本文を落とす。 | いいえ | none | none |
| MKT-27 | ページが表示されている | ヘッダーの "Simulator"、リポジトリの名前、"Open in the simulator"、ひな形のリンク、"Privacy" / "Back to the marketplace" をたどる | それぞれ mblint.shortarrow.jp、GitHub のリポジトリ、`https://mblint.shortarrow.jp/?github=<owner>/<repo>`、github.com/ShortArrow/mblint-rigs、/privacy、/ へ行く。 | S:11, S:26, S:30 | href は期待どおり。 | いいえ | page.test::links back to the simulator from its header; …shows each repository with a link…; …lists the steps for publishing a rig…; …links to the marketplace's own privacy page… | #85 page.test::is titled as the marketplace's privacy page and links back to the marketplace |
| MKT-28 | 混雑、届かない、または一覧がある | GET / | 公開の手順とプライバシーのリンクが、どの場合にも表示される。 | S:19-24, S:30 | どの場合にも表示される。 | いいえ | page.test::lists the steps for publishing a rig, whether or not…; …links to the privacy page below the list, also when there is no list | none |
| MKT-29 | 古い一覧を保持しているときに、GitHub がリポジトリ 0 件と答える | GET / | （MKT-10 と同じ）空の答えが保持した一覧を置き換える。 | S:9（トピックを外したリポジトリは場所を失う） | 200、空の一覧で古いものを置き換えて保持する。 | いいえ | none | none |

観測していないもの：答えない GitHub への問い合わせと、Cloudflare のランタイムが `HEAD` 要求の本文をどう扱うか。
