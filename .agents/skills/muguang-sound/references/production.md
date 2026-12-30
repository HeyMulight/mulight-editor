# 制作流程与命令

在 Windows 使用 Python 3.11+，NumPy、Pillow、可编码 H.264 和 AAC 的 FFmpeg。优先试 Codex 自带 Python。FFmpeg 可在 PATH 或 C:/Program Files/ffmpeg/bin。中文字体默认微软雅黑粗体，也可设置 MULIGHT_FONT 指向本机的中文字体。可选环境变量 MULIGHT_DRAFT_DIR 指向真实的剪映草稿根目录，默认使用当前 Windows 用户的 JianyingPro 本地草稿目录。普通 --link 导入不需要 MCP、登录或付费剪辑任务。

以下示例以 PowerShell 在任务工作区执行。把 $skill 改成本技能实际安装位置。项目版优先指定项目中的 .agents/skills/muguang-sound，直接解压版使用 skills/muguang-sound。使用短、唯一的工程目录，保留工作副本，避免 Windows 路径过长。所有中间文件由 Codex 准备。

~~~powershell
$skill = Join-Path $env:USERPROFILE '.codex/skills/muguang-sound'
$py = Join-Path $env:USERPROFILE '.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe'
if (!(Test-Path -LiteralPath $py)) { $py = 'python' }
$P = Join-Path $skill 'scripts/produce.py'
$ML = Join-Path $skill 'scripts/muguang.py'
& $py -B -X utf8 -c "import numpy,PIL"
~~~

## 安装与监看

Codex 自动剪辑在开剪前运行 scripts/codex_studio.py --serve --workspace "当前工作区" --monitor "outputs/新工程"，打开其 CODEX_MONITOR 到内置浏览器并保持服务。不要预建新工程目录。制作信号只写入本工作区 work/mulight-codex，首页空闲时跟随。未打开面板时由 Codex 使用内置浏览器打开。命令行单独运行的 --watch 用于用户明确希望打开系统浏览器的情形。

制作监看从本工作区 outputs 的直接子目录读取工程和日志，媒体按需分段读取。制作记录保留最近 4096 条，历史项目按原文件展示，不补造时间。用户可切到其他目录查看本机日志。没有日志的旧工程可回看已有预览。项目索引与媒体不得写入公用仓库。


安装完成后运行无参数校验。已离线导入时优先使用现有目录，校验声音和输出清单用 --welcome。网络受限时可在 [离线安装页](https://heymulight.com/mulight-editor/#offline) 获取含 install.py、Skill 和 600 条音效的完整包。使用已安装的音效库时，可通过 MULIGHT_SOUND_BANK 指向基础库或完整库根目录，完整库需含 pro/index.json。无需重复下载。缺失时任选一个补齐方式。--fetch 从作者维护的版本分支取回压缩包，按内置清单核对索引、说明和 WAV，校验文件散列，已存在的不同内容会被保留并提示。

~~~powershell
$bank = Join-Path $skill 'scripts/bank.py'
& $py -B -X utf8 $bank
# 离线复制
& $py -B -X utf8 $bank --from-dir '已有的完整音效目录'
# 或联网补齐
& $py -B -X utf8 $bank --fetch
~~~

## 检索与分层

运行 `scripts/bank.py --fetch` 安装或升级到 600 条音效。仅升级校验匹配的旧版官方文件，自动备份在音效库的 .previous-* 目录。可从两个历史版本直接升级，遇到同名自定义文件时会停止并保留原件。已完整安装时无需联网。

已下载[离线素材包](https://github.com/HeyMulight/mulight-sfx/archive/refs/heads/sfx-600-v3.zip)时，可直接从压缩包导入。以下示例中把 `$zip` 换成实际文件。

~~~powershell
$zip = 'D:/Sounds/mulight-sfx-sfx-600-v3.zip'
& $py -B -X utf8 $bank --from-zip $zip
& $py -B -X utf8 (Join-Path $skill 'scripts/soundlib.py') "金属 产品落台" --at 3.10 --limit 4
~~~

原 01–62 和项目补充编号 101–999 的含义不变。新增编号从 1001 到 1538。只需要基础库时加 `--fetch --base-only`。本工具的安装目录只储存声音、索引与许可，离线试听页保留在原 ZIP 中。

- 先查动作，再查材质和声音长度。可搜 `数字递增`、`湿地脚步`、`机械运转`、`UIData`，加 `--max-sec 1.2` 限制素材时长。
- 自动分析识别切镜、明暗突变、加速、局部弹出和停稳，根据风格及可用时长轮换声音。镜头内容和具体材质由 Codex 复核，单凭像素变化无法识别所有物体。文字入口会按关键词推荐短声。
- `at` 表示动作在画面中的时间。1047 号爬升的同步点在素材内 1.994 秒，若标题在 3.10 秒落定，素材从 1.106 秒开始。编辑器默认保留扩展音效完整前后段，画面边界会裁切。波形估算点要复听。
- 例如在 3.10 秒用两个独立片段叠出标题出现。将下列数组存为 UTF-8 的 `cues.json`，作为 `--cues` 输入。其他落点也应保留在同一数组中。示例要求视频长于 3.4 秒。

~~~json
[
  {"at": 3.1, "sfx": 1047, "db": -19, "why": "片名出现前蓄力"},
  {"at": 3.1, "sfx": 1075, "db": -15, "why": "片名落下的重音"}
]
~~~

`db` 是建议峰值目标，最终混音会根据人声、重叠和峰值余量调整。声音库的来源、格式及使用范围见[说明](https://github.com/HeyMulight/mulight-sfx/blob/main/sfx600/使用指南.txt)。

如制作无旁白宣传片，使用独立配乐，完全移除源视频声音。保留原片已有画面文字，不新增字幕。下面的 --local 只生成本地草稿，要写入剪映时在准备阶段用 --link 替换。

~~~powershell
& $py -B -X utf8 $P outputs/demo --video work/picture.mp4 --no-voice --bgm work/score.wav --prepare --local
& $py -B -X utf8 $ML serve outputs/demo --open
~~~

制作监看页按真实过程更新。上方显示阶段，下方可看画面、点时间线、搜索音效编号或理由。待复核时独立画面轨静音，点试听可单听预处理音源。取消勾选后，联动页点击「生成本地稿」或「写入剪映草稿」，核对目标并确认。提交后可播放混音、查看峰值和轨数。离线 HTML 允许导出复核音效.json，由 Codex 用 ML plan 提交。不要同时走两条提交路径。页面提交会核对工程和方案签名。按镜头切开的是预剪后的画面轨，未经处理的母片仍保留在原处。

## 文案入口

先用 Sound 做出独立旁白和配乐。按意群分行，保留数字的正确读法。分句音频写在 takes.json 同级，文件内容如 ["01.wav","02.wav","03.wav"]。三行稿件要有三个文件，三行画面重点。单行稿件会按句号、问号、感叹号拆分。动效模板以旁白定时，短句可用简洁重点字卡。涉及操作步骤、商品或数据时优先按内容定制画面，再用视频入口。字幕独立输出，模板文字已合成在画面里。

~~~powershell
& $py -B -X utf8 $P outputs/新片 --title 新片 --script work/口播.txt --takes work/takes.json --headlines work/字卡.txt --bgm work/配乐.wav --prepare --link
~~~

整轨旁白可用 --voice work/旁白.wav 替换 --takes，再加 --starts work/起点.json，示例 [0,3.2,6.45]。每行一个起始秒数，从 0 开始，末句结束自动取片尾。省略时会估测，见分镜.json 的 estimated。不能截掉尾音。配乐短于画面时检查提示，按需补足或保留有意的尾静音。长片按段处理再组合。用户指定无配乐或原声已有配乐时省略 --bgm。

## 视频入口

~~~powershell
& $py -B -X utf8 $P outputs/教程 --title 教程 --video work/原片.mp4 --cuts work/选段.json --voice work/旁白.wav --script work/口播.txt --starts work/起点.json --bgm work/配乐.wav --prepare --link
~~~

- 选段.json 如 [[2.1,6.8],[9,13.5]]，单位为源片秒，可按叙事调整顺序。省略 --cuts 时保留整片。--shots 指定最终画面切点秒数数组，如 [1.8,4.3]，不含首尾。默认依据选段、检测的切镜或文案分镜建 V1 片段。画面片段共享渲染后的无声视频，可移动与修剪，原始动画图层不在剪映里。
- 新旁白配带声素材时，原声独立保存为现场声，默认 -18 dB，可指定 --natural-db -12。旧人声或配乐冲突时用 --mute-source 保留静音轨。现有口播清晰则用 --original-dialogue 替换 --voice，保留整条原声作为 A1。此模式也能用经核对的逐行转写和 --starts 分句。
- 用户仅需配音效或全片无需旁白时，用 ML new 工程目录 --video 画面 --prepare --link，可选 --bgm，之后同样执行 ML plan。该旧入口指定 --voice 会替换原声。新作优先用 P 以保留现场声。
- --style quiet、normal、impact 控制候选声音密度。--prepare 暂停在画面分析，供 Codex 自行复核，不要求用户操作。已有人审定的完整方案时可以直接 --cues work/声音.json 并去掉 --prepare。

## 声音表与交付

复核后执行以下命令。此处只执行与当前工程对应的一组。示例使用教程工程。

~~~powershell
& $py -B -X utf8 $ML plan outputs/教程 work/声音.json
& $py -B -X utf8 $ML status outputs/教程
~~~

声音.json 是完整列表，例如

~~~json
[
  {"at":1.1,"sfx":51,"db":-18,"pan":0.12,"why":"第二下鼠标按键"},
  {"at":2.8,"sfx":11,"db":-20,"speed":1.08,"why":"窗口横向切换"},
  {"at":3.2,"sfx":62,"db":-21,"why":"保存完成"}
]
~~~

at 是动作落点秒，不是音频开头。sfx 为 1–62，db 为让位前目标峰值，通常 -24 至 -10。pan 为 -1 至 1，speed 为 0.35 至 3。anchor 为素材内动作秒，默认库锚点。before、after 为起势和尾音的最大保留秒数，默认 0.45 和 0.82。环境声按场景延长，重叠音效自动分轨。重要动作逐帧看，检查听感，不能机械填满空白。

临时拟音在准备后存入工程的 补充音效/101.wav 到 999.wav，统一立体声 48 kHz PCM16。事件中写 sfx、name 和实测 anchor。它只影响本工程。补充音效也会作为独立 WAV 导出。计划重跑时保留原声、人声和配乐。

--link 首次发布只创建一个独立命名草稿，保留项目目录内的工程、试听及历史。--local 用于纯本地试做和隔离验证。工作区草稿使用绝对素材路径，不能只搬走 JSON。正式发布首选 --link。完成后检查校验.json 的 shots、tracks、clips、effects、peakDB、rebuildMaxPCM，及联动状态和实际导入文件。剪映兼容性以目标客户端打开结果为准。
