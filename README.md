<img src="branding/readme.png" width="230" alt="沐光剪辑台">

# 沐光剪辑台 6.1 · Mulight Editor

**让 Codex 剪第一版，在剪映里精剪。** 给 Codex 文案或素材，拿到可继续编辑的剪映草稿。画面、人声、配乐分别成轨，单条音效可以独立调整。

**[复制全局安装指令](https://heymulight.com/mulight-editor/#codex)**　·　[完整安装说明](#安装)　·　[备用下载](https://heymulight.com/mulight-editor/#offline)

## 制作监看与历史工程

给 Codex 素材开始剪辑时，Skill 默认在对话右侧打开本机制作监看。已在空闲首页时会跟随新任务。若右侧已有未保存的剪辑，保留原页面，另开监看。需要支持内置浏览器的 Codex 客户端。

- 在首页点 **制作监看**，可以搜索当前工作区下的旧工程，查看阶段、时间、声音落点和制作记录。从监看、审片或多轨页点 **返回首页** 回到工作区。
- 旧工程没有日志时只显示已有信息。网页版和其他目录用 **选择工程目录** 在本机查看历史记录与已有预览，文件不会上传。
- 面板只读取当前工作区 outputs 的直接子目录。监看和查看记录不会写入剪映。说「打开制作监看」可重新进入。

## 沐光创作室

打开本目录的 `studio.html`，从首页或多轨时间线进入 **创作室**。本地初剪使用你选择的素材。把创作要求交给 Codex，可继续做选镜、配音、动态包装和配音效。

| 选择 | 本地初剪 |
| --- | --- |
| 商业宣传片 | 从每段视频挑选动作和细节较清晰的一段，按顺序排列，可加大字和原速配乐 |
| 产品口播 | 按人声长度分配画面，逐行生成可编辑字幕。有独立录音时参考附近停顿 |
| 软件实操演示 | 保留完整录屏顺序和原声，按每段录屏添加步骤标题 |

**品牌片尾** 可单独使用。内置剪辑台、音效库、实验室三款 4 秒横版片尾，也能导入自己的视频。选好后点击「播放片尾」，再点「生成初剪」或「插入片尾」。原工程追加的内容放在片尾之前，可撤销。声音在 A3，画面在 V1。保存工程会包含原始素材，分享前请检查文件内容。

**成功标志**　时间线出现独立片段，保存的 `.mulight` 文件可以重开。字幕时间需试听复核。画面短于配音时补充画面，改片尾时先解锁相应轨道。只有文案时，选「复制给 Codex」或「保存制作单」并附素材。已连接的本机面板可点「交给 Codex」，回到原对话发送「按所选任务开始」。制作单包含文字、选项和文件名，不含素材本身。

开发时修改 `skills/muguang-sound/assets/creative` 后，在仓库根目录运行 `python -B -X utf8 skills/muguang-sound/scripts/build_editor.py` 更新独立版。用 `node tests/creative.cjs` 测试本地初剪，已准备 600 条音效库时可运行 `node tests/creative_panel.cjs` 验证 Codex 本机面板。需要 FFmpeg、Chrome 和 Playwright。

### 案例库、制作与审片

[打开创作室](https://heymulight.com/mulight-editor/studio.html#creative)　·　[观看 6 部完整案例](https://heymulight.com/mulight-editor/studio.html#cases)　·　[收录自己的成片](https://heymulight.com/mulight-editor/studio.html#collect)

| 商业宣传片 | 产品口播 | 软件实操 |
| --- | --- | --- |
| [![沐光音效库](skills/muguang-sound/assets/creative/posters/sfx600.webp)](https://heymulight.com/mulight-editor/studio.html#cases/sfx600) | [![听球猜材质](skills/muguang-sound/assets/creative/posters/guess.webp)](https://heymulight.com/mulight-editor/studio.html#cases/guess) | [![卡带广告怎么剪成飞车片](skills/muguang-sound/assets/creative/posters/reframe.webp)](https://heymulight.com/mulight-editor/studio.html#cases/reframe) |
| [沐光音效库 · 36 秒](https://heymulight.com/mulight-editor/studio.html#cases/sfx600) | [听球猜材质 · 33 秒](https://heymulight.com/mulight-editor/studio.html#cases/guess) | [卡带广告怎么剪成飞车片 · 43 秒](https://heymulight.com/mulight-editor/studio.html#cases/reframe) |
| [MULIGHT 品牌片尾 · 16 秒](https://heymulight.com/mulight-editor/studio.html#cases/detail) | [生死27秒 · 56 秒](https://heymulight.com/mulight-editor/studio.html#cases/rewind) | [只改一个地方 · 48 秒](https://heymulight.com/mulight-editor/studio.html#cases/one-change) |

在浏览器点封面或时间点播放完整案例。点「采用方法」把做法带入新片。Windows 桌面版保持离线，可复制成片地址到浏览器观看。另有《剪完还能改》《一镜三声》《改哪儿了》三份方法拆解。选择案例不会把原片放进新工程。阅读 [9 个案例的制作经验](skills/muguang-sound/references/case-lessons.md)。

在剪辑台首页点「案例库」，选案例，再点「采用方法」。三种模式共用同一套案例资料。制作单带上创作方向、素材名称、案例和片尾，原视频需要另附。完整案例由官网按需播放，安装包只带封面和方法。

- 宣传片可用「同一镜头做三次配声对照」，导入一段画面与三条音效，每次回放用同一段底乐。普通初剪配有音乐且设置每镜上限时会在上限附近找重音。
- 产品口播可导入 UTF-8 SRT。成功后字幕位置遵循原时间码。时间码超出画面时原工程保留。
- 软件实操可选初剪和返修视频，两边同步拖动。用 Codex 制作时还能在独立的本地编辑器里采集 A3 音量调整步骤，保留工程副本。
- 「自动审片」检查当前时间线，也可对本地成片抽样。交付前让 Codex 运行 [逐帧审片](skills/muguang-sound/references/auto-review.md)。打开输出的审片.html 或在剪辑台载入审片.json，点击时间查看提示。

[创作 Skill 说明](skills/muguang-sound/references/creative.md) 包含制作单、实际选段、音效同步点、渲染和审片的运行方法。审片依赖 Python、NumPy、FFmpeg 和 ffprobe。自动操作和渲染还需要 Node、Playwright 及 Chrome 或 Edge。新功能可用 `node tests/studio.cjs 新测试目录` 验证。

### 把自己的作品放进案例库

打开「案例库」内的「＋ 收录案例」，拖入成片，选择「我的案例」或「参考案例」，点「开始拆解并入库」。可以一次放入多条视频。单条还可以附上 SRT 字幕、分轨音频、沐光工程或源文件。把不同版本的作品名设为相同即可归组。

出现带缩略图的案例卡即为成功。点时间跳看候选切点、声音强段和停顿，选「采用这个方法」带入创作室。商业宣传片可以按候选镜头时长试剪新素材。抽样可能把闪光当作切点。请对照原片复看。

新收录的副本只保存在当前浏览器或桌面版的数据中。需要换设备、清理数据或切换入口时，先点「备份」，再在新入口选择 `.mlcase` 恢复。备份包含视频和附件，请妥善保管。若打不开原片，试用 H.264 视频和 AAC 音频的 MP4，或为磁盘索引重新定位原片。更多用法见 [私人案例库](skills/muguang-sound/references/casebook.md)。

## 在 Codex 中使用

装好后直接说 **打开沐光剪辑台**。对话里会显示真实验收结果、七个选项和五份清单。右侧内置浏览器打开本机工作区。无需另开网站或桌面程序。

① 发一段文案，自动制作视频  
② 发一条视频，自动配乐和音效  
③ 发一堆素材，自动剪辑成片  
④ 发一条参考片，学习它的剪辑节奏  
⑤ 发甲方修改截图，逐条返修验收  
⑥ 打开多轨时间线，手动精剪  
⑦ 分轨导入剪映，继续编辑  

直接发素材和编号即可。也可以先在面板选任务，再在对话发「按所选任务开始」和对应素材。面板只在本机记住最近的选择，30 分钟内可读取。不会代你发送消息。第 6 项直接打开内置多轨精剪。想继续已有工程可选「打开工程」。

本机面板仅绑定 127.0.0.1，空闲两小时停止。重新说「打开沐光剪辑台」即可启动。若宿主限制内置浏览器或本机服务，仍可在 Codex 对话里发素材。官网只用于安装指引，[网页手动版](https://heymulight.com/mulight-editor/studio.html)与本机工作区分开。

## 配音库

直接对 Codex 说「打开配音库」。

多轨工具栏点 **配音库**，也可从 **字幕与旁白** 带入文案。选择语言和角色，绑定自己在 Sound 中的声线昵称或本地代号，添加自有样音试听。点 **复制配音指令** 发给 Codex，完成后把音频导入 A1。角色是选角建议，公开包不含任何私人声线或样音。绑定和试听仅保存在当前浏览器或桌面端，清除站点数据会删除这些记录。生成语音需要可用的 Sound 账号。

## 从空白时间线开始

1. 点 **新建多轨工程**。点轨道左侧的 **＋**，或把文件拖到对应的轨道。V1 放画面，A1 放原声或人声，A2 放配乐，A3 放音效。能解码的原声会跟随画面，解除关联后可单独调整。
2. 选中片段，移动播放头，按 **S** 分割。拖动边缘裁剪，拖动中间调整位置。音量、淡入和淡出在右侧调整。点轨道锁可锁定或解锁。
3. 点 **保存工程** 下载含素材的 `.mulight` 文件。换电脑后打开剪辑台，选 **打开沐光工程 → 打开多轨文件**。工程内含原始素材，分享前请核对文件内容。
4. 退出剪映，点 **同步到剪映**。重新打开剪映，在本地草稿中查看。再剪时打开同一个 .mulight 文件，改完再同步。工程改名不改变绑定，新建工程会另分配 ID。
5. 选 **4K UHD → 导出视频**。16:9 输出 3840×2160，9:16 输出 2160×3840，其他比例按长边 3840 等比输出。时间线按 30 fps 编辑。4K 逐帧导出需要可用的 WebCodecs H.264 编码器。优先 MP4 + AAC，缺少 AAC 编码器时用 MOV + PCM。编码数据上限约 1.9 GB，长片请分段或在剪映内导出。

### 手动工程同步范围

Windows 便携版从首页新建或打开多轨文件，自动使用默认的本机剪映草稿根目录。网页版使用桌面 Chrome / Edge，选择 **com.lveditor.draft**，粘贴该目录的完整路径并授予读写权限。浏览器无法判断剪映是否已退出，请自行确认。使用自定义目录时请用网页版。

每个项目对应一个 Mulight-工程ID 文件夹，改动前保留 Mulight-backups。相同文件的副本共享 ID。支持重新剪辑画面、音量、淡入淡出、原声音轨、配乐、并行音效和可编辑文字。请在剪映中复核文字的字形和位置。导入大文件时优先提取普通 MOV / MP4 的内嵌音频。若提示按需播放，请另行导入可解码音频并移除不支持的原声片段。

**改节奏时保住后面的卡点**　选 V1，用「固定时长变速」保留首尾切点。想让第一镜多停 6 帧，在「移动切点」输入 6，下一镜等量缩短。两镜总长不变，关联原声跟随，配乐和独立音效留在原时间。要复听这两镜里的动作音。剪映内常规变速可调。旧版合成视频无法恢复源镜头的原始倍率。

**继续修改同一草稿**　第一次同步后请立即保存 .mulight，之后从这一份继续。直接写文件前需退出剪映。剪映改过的兼容单时间线只尝试按片段 ID 合并无冲突的 A3 音量、起点。无法安全识别的改动会停止。

**剪映开着时**　Windows 便携版可将单独的音效改动交给正在执行任务的 Codex。打开对应草稿，让 Codex 等待一次音效同步，改音量并点「更新剪映草稿」。官方 MCP 核实工程与时间线，Codex 通过界面核对、填写和复查音量。旧值冲突就停止。没有执行中的 Codex 时仅生成本机请求。剪映内已精剪的画面、字幕和曲线变速仍需逐项处理。详见[适用范围与操作步骤](skills/muguang-sound/references/native-retime.md)。

手动工程工具栏提供参考片节奏标记、标题包装、字幕和旁白导入、制作监看、分层工具、返修留档、参数和剪映修改单。先在「返修对照」留档，再修改镜头并查看差异。分层工具可单独保存 MU6 源文件，回到主时间线后加入的是渲染片段。Codex 工程目录仍使用原有审片与返修流程。

## 其他用法

[Windows 便携版](downloads/Mulight-6.1-Windows-x64.zip)　·　[手动网页版](downloads/Mulight-6.1-Web.zip)

| 想做的事 | 下载和使用 |
| --- | --- |
| 看视频、写带时间的修改意见 | 解压 Windows 包，双击 **Mulight.exe**，拖进 MP4。按 **C**，写意见，点 **添加批注**，最后 **导出修改单**。不需要 Codex。 |
| 拆参考片、复用节奏 | 进 **拆解参考片**，选择视频，复核切点，保存模板。再换成自己的素材。 |
| 在浏览器里试用 | 解压网页版，用桌面 Edge 或 Chrome 打开 **studio.html**。 |
| 让 Codex 自动选镜头、配声音、出剪映草稿 | 直接在 Codex 对话发视频或文案。首次安装用官网指令。 |
| 继续改已有工程 | 桌面版按 **Ctrl + O**，选完整工程里的 **工程.json**。生成过的多轨工程带有独立页面，可打开 **审片台.html** 或 **沐光剪辑台.html**。 |

**桌面版** 适用于 Windows 10/11 x64，建议 .NET Framework 4.8。请先完整解压，保留 EXE 同目录的 DLL 和 HTML。缺少 WebView2 时可从 [微软官网下载运行时](https://developer.microsoft.com/microsoft-edge/webview2/)。便携版未做代码签名。可以核对 ZIP 的 [SHA-256](downloads/SHA256SUMS.txt)，也可以从 [桌面源码](desktop/) 自行构建。Ctrl + H 返回首页。

**桌面版和网页版可独立使用**。初次拖入视频时，时间条按区间取样。拆参考片才会分析切点。批注保存在当前设备的本地配置里，请在换电脑、移动或更新程序前导出。普通视频没有沐光多轨工程，打开它只做预览和批注。网页版选择已有工程目录可预览成片，多轨操作可打开对应目录内的多轨页面。

**AI 制作另需 Codex 和 Skill**。桌面版提供可复制的安装与试剪指令。完整安装包内含 600 条音效。音乐和语音需要可用的 Sound 或你有权使用的本地音频。

## 试剪一条

把下面这段和你的视频一起发给已安装 Skill 的 Codex。

> 用 $muguang-sound 给这条视频做一版 30 秒商业短片。先选镜头，避免重复构图，按动作配音效，保持音乐原速。交付审片台和剪映草稿，画面按镜头切开，配乐、人声、各条音效独立可调。

新版本会生成审片台。用真实工程可以切换最近两版，逐帧标记后导出修改单发回 Codex。修改意见仍需核对和执行。剪映中打开的草稿不会自动实时写回。

6.1 增加了[导演与验收流程](skills/muguang-sound/references/director.md)，包括选机位、动作和视线衔接、控制剪辑速度、原速音乐、声音分层，以及按源文件检查画质、重复镜头、暗帧和停帧。机器检查结果仍需人工复看。

## 工程内的画面与声音

对含分镜的 Codex 工程，可让 Skill 接入[参考片库、画面编辑、包装和字幕面板](skills/muguang-sound/references/packaging.md)。参考片库提供剪辑节奏和计时出处。包装和字幕面板支持文字、旁白稿以及参数导出。依赖及第三方声明见 [NOTICES](skills/muguang-sound/assets/packaging/NOTICES.md)。

## 模板与分层视频

[查看模板、代码视频与命令](skills/muguang-sound/references/studio6.md)


1. 点 **拆解参考片**。检测切点、时长、声音重音、画面色调和运动趋势。检查镜头起止及转场建议后导出模板。模板不携带原视频和音轨。
2. 点 **套用到新场景**，批量铺入自己的素材，批量替换文案。可以用同一节奏制作多套作品。
3. 点 **图层** 单独改文字、计数、图表、色块、图片和视频。拖动画面后添加位置、缩放、透明度和旋转关键帧。点 **源代码** 直接编辑场景 JSON。
4. **保存工程** 会带上已引用的素材。也可导出独立 HTML、场景代码或无声 V1 MP4。需要合成声音时，从完整剪辑台送回时间线试放，保存新版工程交给 Codex 接回原混音。

拆解结果是可修改的剪辑建议。无法从扁平视频还原原作者的文字、字体、遮罩和工程。沐光保留画面图层，剪映接收渲染后按镜头切开的 V1 及独立声音轨道。

[安装 Skill](#安装) · [制作流程](skills/muguang-sound/references/production.md) · [同一草稿怎么改](skills/muguang-sound/references/revisions.md) · [音效库](https://github.com/HeyMulight/mulight-sfx)

![沐光剪辑台时间线示意。下方选中的音效从 2.40 秒移到 2.60 秒，增益由 0 降至 −3 dB。](.github/timeline.png)

**运行环境**　Windows 本机 · Codex · Python 3.11+ · FFmpeg。6.1 本地渲染还需要支持 H.264 WebCodecs 的桌面 Chrome 或 Edge。需要接着精剪时，再用剪映专业版打开草稿。

## 更多试剪指令

> 用 $muguang-sound 拆这条参考片的节奏，用我自己的六段素材和文案套版，数字和图表都留成可编辑图层。交付模板、可重新打开的工程和带独立音效轨的成片。

已有沐光工程时，直接把客户的修改截图发给 Codex。

> 按截图逐条改这条片子。音乐保持原速，没给依据的数字先保留。验收后同步原剪映工程，给我看前后对照。

在剪辑台顶部点 **返修对照**，能按意见定位、连播修改前后、查看两版参数差异、筛选待确认项并导出验收单。Codex 读图，项目脚本按编号处理音效、轨道增益和等长换镜。会保留原始主画面，验证输出帧数、区间及混音，记录技术验收与剪映写回状态。详见 [支持范围与验收方法](skills/muguang-sound/references/feedback.md)。

新项目也可以这样开始。

> 用 $muguang-sound 剪这条视频。只保留配乐和音效，音乐按原速播放。先给我看镜头和声音落点，等我确认后再分轨导入剪映专业版。

也可以只给文案，让 Codex 准备分镜、旁白、画面、配乐和拟音。语音与音乐生成需要可用的 Sound 或你有权使用的本地音频。单个混合音轨里的对白和配乐未必能无损拆开。

| 阶段 | 可以看到什么 | 可以做什么 |
| --- | --- | --- |
| 制作监看 | 真实的处理步骤、画面、镜头边界、音效编号和选择理由 | 跳到画面、单听音源、取消不合适的落点 |
| 沐光剪辑台 | 画面、波形、片段起止、增益和淡入淡出 | 拖动、独听、撤销、导出，选中片段后用中文微调 |
| 剪映专业版 | 按镜头切开的画面、分句人声、独立配乐和逐条音效 | 继续精剪。重叠音效会分轨，原画文字仍属于画面 |

**试试指令微调**　选中一条音效，点击「指令微调」，输入「往后移 0.2 秒，降低 3 dB」。检查调整前后的数值，应用后可撤销。这类指令在本地解析。其他要求可连同片段编号和时间码一起复制给 Codex。

**对照上图试一遍**　如果这条音效原本从 2.40 秒开始、增益为 0 dB，调整后应从 **2.60 秒** 开始、增益为 **−3 dB**。独听这条音效，再回到全轨预览，确认它和画面里的动作对齐。

## 600 条音效怎么用

**音效库更新**　11 号已换成「贴耳掠风」B 版。时长 1.6 秒，建议对齐点 0.455 秒。更新 Skill 后运行 `scripts/bank.py --fetch`，已安装旧版会先备份，遇到自定义文件会停止。

[试听 22 个场景](https://heymulight.com/mulight-sfx/sfx600/)　·　[下载纯音效包](https://github.com/HeyMulight/mulight-sfx/archive/refs/heads/sfx-600-v3.zip)　·　[查看检索和分层示例](skills/muguang-sound/references/production.md#检索与分层)

> 用沐光给这个片头配音效。标题在 3.10 秒落定，让 1047 号爬升声在这一帧到顶，叠一层 1075 号重击。两条都留在剪映里，方便我单独改。

自动选音会根据切镜、运动和画面变化给出建议，按声音家族轮换不同选择。具体材质可按用途或 UCS 类别检索。已安装的 62 条音效和旧工程私有编号保持兼容。

## 安装

**已安装**　在 Codex 中说「打开沐光剪辑台」。需要直接进入时间线时说「打开沐光剪辑台，手动精剪」。

**全局安装 · 当前账户跨项目使用**　复制下面的指令发给 Windows 上的 Codex，也可以到[官网](https://heymulight.com/mulight-editor/)点橙色的「复制全局安装指令」。需要时确认下载或写入权限。

~~~text
请用终端读取并检查 https://heymulight.com/mulight-editor/setup.txt 的 Python 源码，临时保存为 setup.py。在当前工作区用 Python 3.11+ 持续运行 setup.py --global --serve。按需申请个人技能目录写入权限，保留工程和自定义文件，失败不改装到项目。看到 CODEX_PANEL 后保持会话，用内置浏览器验收。
~~~

只装到当前工作区时，请复制[项目安装指令](https://heymulight.com/mulight-editor/#project)。全局模式使用 `--global`，写入失败会停止。项目模式使用 `--project`，两者不能同时使用。

使用 `--serve` 时，看到 `CODEX_PANEL` 后保持命令会话运行。再次打开只需说「打开沐光剪辑台」。也可以运行已检查的 `setup.py --open` 打开个人版，项目版加 `--project`。此操作只启动本机面板，不下载或重装。若提示 `WinError 5`，检查 Codex 是否已获准写入目标目录。

按上方指令安装，Codex 会在对话中显示欢迎引导。脚本校验后，在当前工作区的 outputs 下生成一个新目录，包含可搜索的「欢迎.html」和五份清单。下次要重新生成，直接说「给我沐光剪辑台的五份清单」。

| 清单 | 你能查到什么 |
| --- | --- |
| 安装验收 | Python、NumPy、Pillow、FFmpeg 编解码、剪映草稿目录及音效校验结果 |
| 功能 | 从文案、素材、参考片或反馈截图开始，可以交付哪些内容 |
| 常用指令 | 可直接复制的试剪、配音效、改字幕、返修等口令 |
| 音效素材 | 完整库 600 条、22 类，含用途、时长、动作落点、相对路径与来源标注 |
| 使用入口 | 网页、桌面下载、Codex 试剪、音效库和 GitHub |

### 备用下载

[Windows x64 EXE](https://raw.githubusercontent.com/HeyMulight/mulight-editor/windows-setup/Mulight-Setup.exe)　·　[完整离线 ZIP](https://heymulight.com/mulight-editor/6.1-600-r5/Mulight-6.1-600.zip)　·　[安装源码](install.py)　·　[EXE 源码](desktop/Setup.cs)　·　[校验值](downloads/SHA256SUMS.txt)

两个包都含剪辑台、Skill、600 条音效和来源说明。Windows EXE 未签名，解包到本机 LocalAppData 下独立的 HeyMulight 目录，校验后尝试用本机 Python 安装 Skill，添加开始菜单快捷方式并启动桌面版。桌面版需要 WebView2。缺少 Python 时仍可使用桌面剪辑台。无需运行 EXE 就能用 Codex 安装。

Codex 通过[官网 Python 源码](https://heymulight.com/mulight-editor/setup.txt)下载并校验完整包。下载失败时，脚本会自动使用官网核心包和音效库。安装过程只访问 `heymulight.com`。可查看[官网校验值](https://heymulight.com/mulight-editor/SHA256SUMS.txt)。如果 Codex 无法联网，把官网完整包和下面的指令一起发给它。完整包使用 LZMA 压缩，手动解压请使用 Python 3.11+ 的 zipfile 或 7-Zip。

~~~text
请用 Python 3.11+ 的 zipfile 将所附沐光完整包解压到新目录，检查源码后在持续命令会话中运行 install.py --global --codex --serve --workspace "当前工作区绝对路径"。保留工程和自定义文件，按需申请个人技能目录写入权限，失败不改装到项目。保持会话并在内置浏览器验收 CODEX_PANEL。
~~~

安装器优先复用相同版本。升级保留旧目录备份和用户额外文件，遇到冲突的同名音效保留原库。兼容旧命令时，只有未指定安装范围才会在个人目录不可写时尝试项目目录 .agents/skills。若两个位置都受限，可用 Codex 打开解压包内含 studio.html 的目录，按项目使用。项目版只在对应工作区生效。若未识别新技能，重新打开会话。安装不修改剪映草稿。

手动复制文件不会触发安装脚本。已有音效库时可用 `scripts/bank.py --welcome` 离线生成清单。仅运行 `scripts/bank.py` 只校验音效。检查到目录不等于验证了剪映同步。

手动安装时，解压[仓库 ZIP](https://github.com/HeyMulight/mulight-editor/archive/refs/heads/main.zip)，把 `skills/muguang-sound` 放在 `%USERPROFILE%\.codex\skills` 下。自定义 `CODEX_HOME` 时使用其 `skills` 子目录。旧版保留相同的调用名和工程启动入口。已有同名目录请先备份，再把原有的 `assets/sounds` 留给新版使用。

在技能目录执行以下命令，随后新开 Codex 会话。

~~~powershell
python -B -X utf8 scripts/bank.py --fetch
python -B -X utf8 scripts/bank.py
~~~

- 使用 Windows、Python 3.11+、NumPy、Pillow 和支持 H.264 / AAC 的 FFmpeg。导入剪映需 Windows 版剪映专业版。直接生成本地草稿无需 MCP。
- 音效由 [沐光音效库 · MuLight SFX](https://github.com/HeyMulight/mulight-sfx) 独立维护，完整库包括原 62 条和 538 条上游标注为 CC0 的扩展音效。安装脚本核对索引和每条 WAV 的 SHA-256，补齐缺项并备份后升级旧版官方 11 号、来源说明与对应索引，自定义同名音效会保留并提示。下载过音效包时可使用 `--from-zip 文件路径`。只装基础库使用 `--fetch --base-only`。已有音效目录也可用 `--from-dir` 离线导入，或用 `MULIGHT_SOUND_BANK` 指向已有库。
- 生成后双击项目里的 **启动沐光联动.cmd** 进入本机联动页面。直接打开 HTML 适合离线预览和导出参数。网页只监听本机，素材留在工程目录。

### 怎么确认装好了

- 校验时看到 `通过 · 600 条 WAV`，说明完整库和索引已通过检查。仅安装基础库时为 62 条。新开 Codex 会话后，用上面的试剪指令测试一个素材副本。
- 如果提示缺少文件，检查网络后重试 `--fetch`。如果提示版本不同，请保留原目录，给 `MULIGHT_SOUND_BANK` 指定一个独立目录再试。
- 如果只能离线预览，请从生成的项目目录双击 **启动沐光联动.cmd**。直接打开 HTML 不会启动本机联动服务。

## 关于同一草稿

若剪映已将项目保存为不可直接读取的格式，沐光会在确认的本地版本上继续返修，输出预览、验收单与未写回的剪映修改单。不会绕过保护或把本地验收当成同步成功。

首次交付可以写入剪映草稿目录。已绑定的兼容普通 JSON 草稿支持部分音频调整和沐光侧等长换镜。保留原时间线 ID 和已有分镜边界。剪映运行时排队，退出后由联动服务提交，也可让 Codex 补做写回核验。遇到冲突、复杂时间线或无法读取的格式会暂停。**两个编辑器同时打开时不保证实时双向同步。** 剪映助手为可选功能，核对范围和可能的积分消耗后再发送。

本工具独立开发。剪映模板来源见[说明](skills/muguang-sound/assets/来源.txt)和[原许可](skills/muguang-sound/assets/pyJianYingDraft-LICENSE.txt)。音效适用[单独的使用说明](https://github.com/HeyMulight/mulight-sfx/blob/main/sfx600/使用指南.txt)。项目音视频、客户资料、录屏及个人声线均不随仓库发布。

