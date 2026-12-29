<img src="branding/readme.png" width="230" alt="沐光剪辑台">

# 沐光剪辑台 6.1 · Mulight Editor

把视频拖进来审片，按 **C** 记下要改的那一帧。也可以把素材和要求交给 Codex，让它剪片、配声音，再把画面和独立音轨送进剪映。

**[下载 Windows 桌面版 · x64](https://raw.githubusercontent.com/HeyMulight/mulight-editor/main/downloads/Mulight-6.1-Windows-x64.zip)**　·　[下载离线网页版](https://raw.githubusercontent.com/HeyMulight/mulight-editor/main/downloads/Mulight-6.1-Web.zip)　·　[安装 Codex Skill](#安装)　·　[校验值](downloads/SHA256SUMS.txt)

![沐光剪辑台首页，选择本地视频、打开工程、拆解参考片或复制 Codex 安装指令](.github/home.jpg)

## 先选一种用法

| 想做的事 | 下载和使用 |
| --- | --- |
| 看视频、写带时间的修改意见 | 解压 Windows 包，双击 **Mulight.exe**，拖进 MP4。按 **C**，写意见，点 **添加批注**，最后 **导出修改单**。不需要 Codex。 |
| 拆参考片、复用节奏 | 进 **拆解参考片**，选择视频，复核切点，保存模板。再换成自己的素材。 |
| 在浏览器里试用 | 解压网页版，用桌面 Edge 或 Chrome 打开 **studio.html**。 |
| 让 Codex 自动选镜头、配声音、出剪映草稿 | 选 **交给 Codex 自动剪辑**，复制安装指令给 Codex。安装后新开会话，发视频或文案，再发下方的试剪指令。 |
| 继续改已有工程 | 桌面版按 **Ctrl + O**，选完整工程里的 **工程.json**。生成过的多轨工程带有独立页面，可打开 **审片台.html** 或 **沐光剪辑台.html**。 |

**桌面版** 适用于 Windows 10/11 x64，建议 .NET Framework 4.8。请先完整解压，保留 EXE 同目录的 DLL 和 HTML。缺少 WebView2 时可从 [微软官网下载运行时](https://developer.microsoft.com/microsoft-edge/webview2/)。便携版未做代码签名。可以核对 ZIP 的 [SHA-256](downloads/SHA256SUMS.txt)，也可以从 [桌面源码](desktop/) 自行构建。Ctrl + H 返回首页。

**桌面版和网页版可独立使用**。初次拖入视频时，时间条按区间取样。拆参考片才会分析切点。批注保存在当前设备的本地配置里，请在换电脑、移动或更新程序前导出。普通视频没有沐光多轨工程，打开它只做预览和批注。网页版选择工程目录可预览成片，需要多轨时请打开对应工程中的多轨页面。

**AI 制作另需 Codex 和 Skill**。桌面版提供可复制的安装与试剪指令。600 条音效由 Skill 按需获取。音乐和语音需要可用的 Sound 或你有权使用的本地音频。

## 试剪一条

把下面这段和你的视频一起发给已安装 Skill 的 Codex。

> 用 $muguang-sound 给这条视频做一版 30 秒商业短片。先选镜头，避免重复构图，按动作配音效，保持音乐原速。交付审片台和剪映草稿，画面按镜头切开，配乐、人声、各条音效独立可调。

新版本会生成审片台。用真实工程可以切换最近两版，逐帧标记后导出修改单发回 Codex。修改意见仍需核对和执行。剪映中打开的草稿不会自动实时写回。

6.1 增加了[导演与验收流程](skills/muguang-sound/references/director.md)，包括选机位、动作和视线衔接、控制剪辑速度、原速音乐、声音分层，以及按源文件检查画质、重复镜头、暗帧和停帧。机器检查结果仍需人工复看。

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

把下面这段话发给 Codex 即可。

> 请安装 https://github.com/HeyMulight/mulight-editor 里的 skills/muguang-sound。先备份已有同名 Skill，再运行该技能的 scripts/bank.py 校验本机音效库。运行 scripts/bank.py --fetch，从作者的沐光音效库安装或升级 600 条音效并校验。保留我的自定义文件。检查 Python、NumPy、Pillow、FFmpeg 和剪映草稿目录。不要覆盖我的项目。

手动安装时，解压[仓库 ZIP](https://github.com/HeyMulight/mulight-editor/archive/refs/heads/main.zip)，把 `skills/muguang-sound` 放在 `%USERPROFILE%\.codex\skills\` 下。自定义 `CODEX_HOME` 时使用其 `skills` 子目录。旧版保留相同的调用名和工程启动入口。已有同名目录请先备份，再把原有的 `assets/sounds` 留给新版使用。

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
