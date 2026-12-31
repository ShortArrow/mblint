# 利用者の行動

[English](user-actions.md)

この文書には、利用者ができることと、その結果を一覧にしている。各行には、その内容を確かめるブラウザのテストを一つ以上、正確なタイトルで示す。ある操作の行がないのは、その操作のテストがまだ表に記載されていないことだけを意味する。

## 読み込んだフォルダーと rig をページのアドレスで共有する

テスト：[`web/e2e/share-link.e2e.ts`](../web/e2e/share-link.e2e.ts)

| id | Given | When | Then | テスト |
| --- | --- | --- | --- | --- |
| WEB-16 | 公開されている GitHub のリポジトリにフォルダーがある。 | 利用者が GitHub から読み込む操作でそのフォルダーを読み込む。 | ページはフォルダーから読み込んだボード、デバイス、rig をそれぞれの一覧に加える。rig がちょうど一つなら、その rig を適用する。それ以外のときは、どの rig も適用しない。ページのアドレスはそのフォルダーを指す。アドレスの変更でブラウザの履歴に項目は加わらない。 | `loading by the control a folder that holds one rig applies that rig`<br>`loading a folder by the control names it in the page's address without a new history entry`<br>`given a public GitHub folder holds one board, one device and two rigs, when the user loads the folder with the GitHub control, then the page lists the board, the device and both rigs and applies no rig` |
| WEB-27 | あるリポジトリからフォルダーを読み込んでいる。ページのアドレスはそのフォルダーとそこにある rig の一つを指している。 | 利用者が別のリポジトリからフォルダーを読み込む。 | ページのアドレスでは、前のフォルダーとその rig の両方が新しいフォルダーに置き換わる。 | `given the page's address names a loaded folder and one of its rigs, when the user loads a folder from another repository, then the new folder replaces both the previous folder and its rig in the address` |
| WEB-30 | ページのアドレスはフォルダーとそこにある rig の一つを指している。 | 利用者がそのアドレスを開く。 | ページはフォルダーを読み込む。フォルダーにある rig の数によらず、アドレスが指す rig を適用する。 | `an address naming a folder and one of its rigs loads the folder and applies that rig`<br>`an address naming the only rig of a folder applies it` |
| WEB-31 | ページのアドレスはフォルダーを指している。アドレスにある rig のパスは、そのフォルダーから読み込んだどの rig も指さない。 | 利用者がそのアドレスを開く。 | ページは該当する rig がないパスを示す。どの rig も適用しない。 | `an address naming no rig of the folder reports the path and applies no rig`<br>`an address naming no rig of a folder holding one rig applies no rig and names none`<br>`an address naming a rig that cannot be read applies no rig, though the folder holds one other` |
| WEB-32 | ページのアドレスはフォルダーとそこにある rig の一つを指している。 | 利用者が別のボードを選ぶか、ボードを読み込むか、ボードを作成するか、ほかから読み込んだ rig を適用する。 | アドレスにはフォルダーが残り、rig が除かれる。 | `applying a rig of the folder adds it to the address, and choosing another board removes it`<br>`applying a rig from elsewhere removes the folder's rig from the address`<br>`given a rig of the folder named in the address, when a board file is loaded, then the address names the folder alone`<br>`given a rig of the folder named in the address, when a new board is created, then the address names the folder alone`<br>`given the page's address names a folder and one of its two rigs, when the user chooses another board and gives the address to another person, then that person opens the address and sees the folder with no rig applied` |
| WEB-33 | ページはフォルダーを読み込んで自身のアドレスを変更している。 | 利用者がブラウザで戻る。 | ブラウザはこのページの前に訪れたページに戻る。 | `given the page has changed its own address after loading a folder, when the user goes back in the browser, then the browser returns to the page visited before this one` |
| WEB-41 | ページのアドレスはフォルダーとそこにある rig の一つを指している。 | 利用者が rig を空にする。 | アドレスにはフォルダーが残り、rig が除かれる。 | `given the page's address names a folder and one of its rigs, when the user clears the rig, then the address keeps the folder and drops the rig` |
| WEB-72 | ページのアドレスはフォルダーだけを指している。そのフォルダーには rig がちょうど一つある。 | 利用者がそのアドレスを開く。 | ページはその唯一の rig を適用する。その rig をアドレスに加える。 | `an address naming a folder that holds one rig, and no rig, applies that rig and names it` |
| WEB-73 | ページのアドレスは読み込めないフォルダーを指している。 | 利用者がそのアドレスを開く。 | ページはフォルダーを読み込めないことを示す。アドレスにフォルダーがないときと同じようにページが開く。 | `given the page's address names a folder that cannot be loaded, when the user opens the address, then the page reports the failure and opens as it would without the folder` |
| WEB-74 | 利用者が GitHub から読み込む操作でフォルダーを読み込む。そこにある rig の一つを適用し、ページのアドレスを別の人に渡す。 | その人が自分のブラウザでそのアドレスを開く。 | 同じフォルダーが開き、同じ rig が適用される。 | `given the user loads a folder with the GitHub control and applies one of its rigs, when another person opens the address the user gives them in their own browser, then they see the same folder with the same rig applied` |
| WEB-75 | ページのアドレスはフォルダーだけを指している。 | 利用者がそのフォルダーにある rig の一つを適用する。 | ページはその rig をアドレスに加える。 | `applying a rig of the folder adds it to the address, and choosing another board removes it` |

## ディスクからファイルを読み込む

テスト：[`web/e2e/load-files.e2e.ts`](../web/e2e/load-files.e2e.ts)

| id | Given | When | Then | テスト |
| --- | --- | --- | --- | --- |
| WEB-03 | ディスクにボード、デバイス、rig のいずれかの TOML ファイルがある。 | 利用者がファイルを読み込む操作でそのファイル一つだけを選ぶ。 | ページはボードならボードの一覧に加えてそのボードを選び、デバイスならパーツの一覧に加え、rig なら rig の一覧に加えて適用する。 | `given a board file on disk, when the user chooses that file alone with the file control, then the page adds the board to the boards and chooses it`<br>`given a device file on disk, when the user chooses that file alone with the file control, then the page adds the device to the parts`<br>`given a rig file on disk, when the user chooses that file alone with the file control, then the page adds the rig to the rigs and applies it` |
| WEB-04 | ディスクにデバイスの TOML ファイルがある。 | 利用者がページ上の、ファイルを読み込む操作から離れたところにそのファイルをドロップする。 | ページはそのデバイスをパーツの一覧に加える。 | `given a device file on disk, when the user drops it on the page away from the file control, then the page adds the device to the parts` |
| WEB-07 | ファイル名にバックスラッシュが含まれている。 | 利用者がそのファイルをページにドロップする。 | ページはそのファイルを加えず、そのことを示す。 | `given a file whose name contains a backslash, when the user drops it on the page, then the page does not add the file and says so` |
| WEB-10 | 利用者が rig を組んでいる。ファイルの種類は「読めないもの」である。 | 利用者がそのファイルを読み込む。 | ページはファイル名とともにそのメッセージを知らせる。 | `given the user is building a rig, when the user loads a file whose kind is Invalid, then the page reports the file's message with its name` |
| WEB-11 | rig はページにあるボードと二つのデバイスを名指している。一方のデバイスはページにある。もう一方のデバイスのパスはページになく、そのパスの最後の部分と同じ名前の読み込み済みのファイルもない。 | 利用者がその rig を読み込む。 | ページは見つからないデバイスのパスを名前を挙げて知らせる。 | `given a rig names a board and a device the page has and another device it cannot find by path or file name, when the user loads the rig, then the page reports the missing device's path by name` |
| WEB-12 | rig が名指すボードのパスはページになく、そのパスの最後の部分と同じ名前の読み込み済みのファイルもない。 | 利用者がその rig を読み込む。 | ページは見つからないボードのパスを名前を挙げて知らせる。 | `given a rig names a board the page cannot find by path or file name, when the user loads the rig, then the page reports the missing board's path by name` |
