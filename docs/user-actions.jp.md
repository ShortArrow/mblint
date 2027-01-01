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

## エディタで利用者の入力を補完する

テスト：[`web/e2e/completion.e2e.ts`](../web/e2e/completion.e2e.ts)

| id | Given | When | Then | テスト |
| --- | --- | --- | --- | --- |
| WEB-76 | ボード、デバイス、rig のいずれかがエディタで開いている。 | 利用者がキーを打ち始める。 | エディタはそのファイルがその場所に持てるキーで補完を勧める。勧められたキーを選ぶと、打っているキーが補完される。 | `given a board is open in the editor, when the user types the start of a key in a PCIe slot's table, then the editor offers the slot's key and completes it`<br>`given a device is open in the editor, when the user types the start of a key in a card's physical table, then the editor offers the card's key and completes it`<br>`given a rig is open in the editor, when the user types the start of a key at the top of the file, then the editor offers the rig's key and completes it` |
| WEB-77 | ボード、デバイス、rig のいずれかがエディタで開いている。 | 利用者が、ソケットのカテゴリのように取りうる値が列挙されているフィールドで、`=` の後に値を打ち始める。 | エディタは列挙されている値で補完を勧める。一つを選ぶと、値が補完される。 | `given a board is open in the editor, when the user types the start of a socket's category, then the editor offers the category and completes it` |
| WEB-79 | 利用者が列挙された値の一つを最後まで打っている。引用符で囲む値なら、閉じ引用符まで打っている。 | 利用者が Enter を押す。 | エディタは改行し、打った値をそのまま残す。 | `given the user has typed a listed value with its closing quote, when the user presses Enter, then the editor starts a new line and keeps the value`<br>`given the user has typed the whole of a flag's value, when the user presses Enter, then the editor starts a new line and keeps the value` |
| WEB-80 | 列挙された値の一つが引用符で囲まれている。 | 利用者が引用符の内側に文字を打ち、勧められた値を一つ選ぶ。 | エディタは引用符を含む値全体を選んだ値に置き換える。 | `given a listed value stands in quotes, when the user types inside them and chooses an offered value, then that value replaces the whole of the one there` |
## PCIe スロットの平面図を見る

テスト：[`web/e2e/slot-plan.e2e.ts`](../web/e2e/slot-plan.e2e.ts)

| id | Given | When | Then | テスト |
| --- | --- | --- | --- | --- |
| WEB-83 | ボードに PCIe スロットがある。 | 利用者がそのボードを選ぶ。 | 平面図は各 PCIe スロットを位置番号の順に、それぞれの位置に示す。 | `given a board has PCIe slots, when the user chooses the board, then the plan shows each slot at its position in order`<br>`given a board has PCIe slots, when the user looks at the plan, then it says what it leaves out and that distances are not to scale`<br>`given a board without a PCIe slot, when the user chooses it, then the page draws no plan` |
| WEB-84 | ボードに PCIe スロットがある。カードの厚さがスロット 1 個分を超える。 | 利用者がそのカードを PCIe スロットに装着する。 | 平面図はカードを厚さに応じた数のブラケット位置にまたがって描き、カードの長さを示す。 | `given a card is thicker than one position, when the user places it in a PCIe slot, then the plan shows it over the positions it covers with its length`<br>`given two cards of different lengths, when the user places both, then the plan draws the longer at the full width and the other in proportion`<br>`given a short card has a long name, when the user looks at the plan on a narrow screen, then the name and the length stand whole beside the drawing`<br>`given a card in the parts, when the user places it, then its body in the plan has the hue that marks it in the list` |
| WEB-85 | ある PCIe スロットにカードを装着すると、カードが別の空のスロットを覆う。 | 利用者が、カードを装着すると空のスロットが覆われる位置のスロットにカードを装着する。 | 平面図は空のスロットが覆われていることを示す印を付け、カードを装着したスロットの ID を示す。 | `given a card reaches over an empty slot, when the user places the card, then the plan marks that slot as covered and names the slot the card is in`<br>`given a card covers a slot and the ids of the slots are long, when the user looks at the plan on a narrow screen, then the mark stands beside the drawing within the plan` |
| WEB-91 | ボードにカードを装着すると、カードがいくつかのブラケット位置を占め、ほかの位置が空く。 | 利用者がそのカードを PCIe スロットに装着する。 | 平面図はカードが占める位置の数と、空いた位置が続く範囲ごとの位置の数を示す。 | `given a card takes some of the board's positions, when the user places it, then its body says how many it takes and the plan says how many stay free`<br>`given a card is too short for its text, when the user places it, then its body shows only the number of positions, within the body` |
| WEB-92 | ある PCIe スロットにカードを装着すると、カードが別の空のスロットを覆う。 | 利用者がその PCIe スロットにカードを装着する。 | 平面図は覆われた空のスロットの行で、そのスロットを覆うカードの本体に、スロットが覆われていることを示す印を付ける。 | `given a card reaches over an empty slot, when the user places it, then the slot is marked inside the card's body in its own row` |
| WEB-93 | ある PCIe スロットにカードを装着すると、カードが別のカードを装着しているスロットを覆う。 | 利用者がその PCIe スロットにカードを装着する。 | 平面図はスロットを覆うカードの本体の上に、覆われたスロットのカードの本体を重ねて描く。 | `given a slot holds a card, when the user places another card that reaches over it, then the card in the slot is drawn over the body of the other` |
| WEB-89 | 平面図が開いている。 | 利用者が平面図の見出しを押す。 | 平面図が見出しだけに畳まれ、もう一度見出しを押すと開く。 | `given the plan is open, when the user activates its heading twice, then the plan collapses to the heading and opens again` |
| WEB-90 | 利用者が平面図を畳んでいる。 | 利用者がカードを装着するか、別のボードを選ぶか、ページをもう一度開く。 | 平面図は畳まれたままである。 | `given the user has collapsed the plan, when the user places a card and chooses another board, then the plan stays collapsed`<br>`given the user has collapsed the plan, when the user opens the page again, then the plan is still collapsed` |
