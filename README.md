<p align="center">
  <img src="docs/images/logo.png" alt="FAMIBOX" width="520">
</p>

<p align="center">
  <b>ファミコンの曲を、オルゴールの音で。</b><br>
  NSF を直接読み込み、原曲の旋律・拍・和声を保ったまま自動でオルゴールに編曲して再生・書き出すプレイヤー。
</p>

<p align="center">
  <a href="../../releases/latest"><img alt="Download" src="https://img.shields.io/badge/download-Windows%20%7C%20Mac-b8202e?style=flat-square"></a>
  <img alt="Platform" src="https://img.shields.io/badge/platform-Windows%2010%2F11%20%7C%20macOS-c9a24c?style=flat-square">
  <img alt="No install" src="https://img.shields.io/badge/install-not%20required-2a211c?style=flat-square">
  <img alt="License" src="https://img.shields.io/badge/license-MIT-8e6e2a?style=flat-square">
</p>

<p align="center"><b>日本語</b> ・ <a href="README.en.md">English</a></p>

<p align="center">
  <img src="docs/images/welcome.png" alt="Famibox の起動画面" width="860">
</p>

---

## できること

| | |
|---|---|
| 🎵 **NSF をそのまま再生** | `.nsf` も Zophar 形式の `.zip` も解凍せずに読み込み。フォルダごとの一括登録・ドラッグ＆ドロップに対応。 |
| 🎼 **原曲どおりの自動編曲** | 矩形波 1・2 と三角波の発音を **1 つも落とさず、元の時刻のまま** オルゴールに置き換えます。 |
| 🔔 **一打ずつ澄んだ音色** | 24 音のオルゴール素材。1 音は 1 打、金属の倍音と余韻はそのまま。 |
| 📋 **曲名つきの曲目** | ZIP の `.m3u` から曲名を表示。旋律の豊かな曲に ★、打楽器だけの曲も見分けられます。 |
| 💾 **WAV / MIDI 書き出し** | WAV（48 kHz・16 bit・ステレオ）と MIDI。速度・移調・編曲を反映。 |
| 🪟 **ファミコン風の画面** | ドット絵・ブラウン管風の画面・枠なしウィンドウ（Windows）。 |

## 画面

<p align="center">
  <img src="docs/images/player.png" alt="再生画面：作品一覧・ジャケット・曲目" width="860"><br>
  <sub>左に作品一覧、中央にジャケットと書き出し、右に曲目。曲番号を押すとすぐ再生。</sub>
</p>

<table>
  <tr>
    <td width="50%"><img src="docs/images/arrange.png" alt="音色と編曲"></td>
    <td width="50%"><img src="docs/images/stage.gif" alt="演奏画面"></td>
  </tr>
  <tr>
    <td><sub><b>音色と編曲</b>：音色・編曲モード・主旋律・移調・伴奏・余韻。原曲から何音をどう鳴らしたかも表示。</sub></td>
    <td><sub><b>演奏画面</b>（F キー）：櫛歯に向かって音符が落ちてきます。金色が主旋律、青が伴奏とベース。</sub></td>
  </tr>
</table>

> スクリーンショットの表紙は Famibox が自動で描くドット絵です。実際には ZIP 内の画像や Libretro の箱絵を自動で探して表示できます（設定でオフにできます）。

## ダウンロード

[**Releases**](../../releases/latest) から入手してください。インストールは不要です。

| | ファイル | 起動 |
|---|---|---|
| **Windows** 10 / 11（64bit） | `Famibox-3.0-Windows.zip` | 展開して `Famibox.exe`。Microsoft Edge WebView2 ランタイムが必要（Windows 11 は標準搭載）。 |
| **Mac** | `Famibox-3.0-Mac.zip` | `Famibox.app` をアプリケーションへ。初回は右クリック →「開く」。Chrome / Edge / Brave の専用ウィンドウで起動します。 |

署名なしのアプリです。Windows で SmartScreen が出たら「詳細情報」→「実行」を選んでください。

> **ゲーム音楽は同梱していません。** お手持ちの NSF ファイルを読み込んで使います。

## 使い方

1. 起動画面のコントローラーの **FILE**（NSF・ZIP）または **FOLDER** を押して曲を追加。
2. 右の曲目から番号を押すと再生。★ はおすすめ。
3. 右上の <img src="https://img.shields.io/badge/-音色と編曲-d8cfba?style=flat-square"> タブで好みに調整。
4. 中央下で **WAV** か **MIDI** を選び、⬇ で書き出し。

| キー | 動作 |
|---|---|
| `Space` | 再生 / 一時停止 |
| `←` `→` | 5 秒移動 |
| `F` | 演奏画面 |
| `Esc` | 戻る |

## 編曲のしくみ

```mermaid
flowchart LR
  A[NSF] --> B[6502 / APU エミュレーション<br>毎フレーム観測]
  B --> C[音符化<br>矩形波1・2 / 三角波]
  C --> D{編曲モード}
  D -- 標準 --> E[全発音を元の時刻で<br>声部ごとに音域と音量を整える]
  D -- シンプル --> F[エコー・細かい音・濁りを減らす]
  E --> G[オルゴール音源<br>24音サンプル + 残響]
  F --> G
  G --> H[再生 / WAV / MIDI]
```

**標準モード** は原曲の発音を 1 つも消しません。オルゴールらしさは次の 3 つで作ります。

- **音色**：木の響き・クラシック・クリスタルの 3 種類。
- **音域**：声部ごとにオクターブを移し、主旋律は F5 付近、ベースは E3 付近の櫛歯に寄せます。
- **音量**：主旋律 0.84、ベース 0.48、伴奏 0.40、追いかけ（エコー）0.26。

矩形波の **追いかけ（エコー）** は、もう一方の矩形波が 4〜24 フレーム前に同じ高さを大きく鳴らし、同じ遅れが前後 3 秒に繰り返し現れる音として判定します。標準モードでは小さく残し、**シンプル** モードでは消します。

### 非対応

ノイズ・DPCM と一部の拡張音源（FDS・N163 など）は鳴らしません。VRC6 と MMC5 の矩形波・ノコギリ波は読み取ります。

## ソースからビルド

必要なのは Python 3 だけです（npm 不要）。

```bash
python src/build.py          # → dist/Famibox/Famibox.html（ブラウザでそのまま動く 1 ファイル）
```

**Windows（枠なし EXE）**：WebView2 SDK の `Microsoft.Web.WebView2.Core.dll` / `.WinForms.dll` / `WebView2Loader.dll`（x64）を `windows/` に置き、`windows/build.bat` を実行。`.NET Framework 4` の `csc.exe` でビルドします。

**Mac**：`mac/make-app.sh` で `dist/Famibox.app` を作ります。

```
src/       画面・再生・編曲（JavaScript）、音色素材 bank.json、フォント、画像
windows/   WebView2 を使った枠なしウィンドウ（C#）
mac/       .app のひな型
docs/      README 用の画像
```

| ファイル | 役割 |
|---|---|
| `src/worker.js` | NSF を毎フレーム解析して音符化、おすすめ曲の判定 |
| `src/music.js` | 編曲 `arrange()`、エコー判定、オルゴール音源・残響、WAV / MIDI 書き出し |
| `src/library.js` | ZIP・M3U の読み込み、重複除外、保存、ジャケット取得 |
| `src/app.js` `src/actions.js` | 画面と操作 |
| `src/core.js` | NSF エミュレーター（@xromdev/nsf 0.1.0, MIT） |

## クレジット

- オルゴール音色：FluidR3 GM（Frank Wen）/ MIDI.js Soundfonts（gleitz）— CC BY 3.0。加工内容は [`src/CREDITS.txt`](src/CREDITS.txt) を参照。
- NSF エミュレーター：@xromdev/nsf 0.1.0 — MIT。
- フォント：DotGothic16、Press Start 2P — SIL Open Font License 1.1。
- 作品名の照合：libretro-database、表紙：libretro-thumbnails / Arcade Artwork（表紙は各権利者に帰属）。
- 背景・ロゴ・アイコン・コントローラーの絵：Google Gemini で生成。
- Windows 版：Microsoft Edge WebView2 SDK。

## ライセンス

Famibox のコードは [MIT License](LICENSE)。音色素材・NSF エミュレーター・フォントはそれぞれのライセンスに従います。

ファミコンは任天堂の商標です。本ソフトは任天堂および各ゲームメーカーとは関係ありません。
