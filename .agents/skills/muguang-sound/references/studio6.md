> 6.1 从审片台的「工作区」进入拆解与分层工具。单独执行 desk 且未传工程时打开空审片工作区。多轨内入口为「分层工具」。

# 从参考片到可编辑视频

## 使用入口

在沐光工程网页顶部选择「分层工具」，在独立版工作区选择新建分层视频。旧页面先备份再用 ML refresh 更新。没有已绑定 MU6 源码的旧工程会打开空白工程，模板窗口可以读取原时间线镜头节奏。原工程没有分镜表时，应对实际母版重新分析。不要将空白画布当作用户项目保存。

Codex 直接操作以下命令，用户无需安装浏览器扩展、编写 JSON 或手动录屏。C 表示本技能的 scripts/studio.py，P 表示 scripts/produce.py，R 表示 scripts/feedback.py。命令以 Python -B 执行。依赖与原流程相同，另需支持 H.264 WebCodecs 的桌面 Chrome 或 Edge。自动检测失败时设置 MULIGHT_BROWSER 指向浏览器程序。渲染在隔离临时配置中使用本机回环服务，只处理本次素材。网页离线使用优先桌面 Chrome。若环境限制运行无头浏览器，按宿主权限规则处理。

## 分析参考片

~~~text
C analyze reference.mp4 -o work/rhythm.json
C analyze reference.mp4 --threshold 1.4 -o work/fewer.json
~~~

- 先查看参考片及目标素材，区分用户想复用的节奏、动作关系、色彩、文字区域和希望重新设计的元素。仅取获准使用的内容。模板提取不复制参考视频内的音频、图像、标题、台词或文件路径。素材工程和独立网页会包含用户提供的媒体，公开前区别处理。
- 命令行将恒定帧率的画面逐帧缩小到 64×36，结合帧差、颜色直方图变化、局部运动基线和亮度突变检测镜头。单次上限 36000 帧、20 分钟、10–60 fps。手机旋转或变帧率原片先转为方向正确的恒定帧率分析副本。网页上传采用最多 10 帧/秒、总计最多约 3600 帧的快速采样，默认套版为 30 fps，精剪按命令行结果核对。threshold 默认 1，范围 0.5–2。调低可增加候选切点，调高可减少误切。
- 查看 shots 的 start、duration、confidence、brightness、energy、accent、zone、direction、transition。转场和镜头运动根据统计量估计。文字区域优先留出细节较少的上部或下部。hits 为瞬时声音重音，bpm 为估计脉冲速度，缺音频或无法稳定估计时留空。网页长片或大文件会跳过音频分析。不能把每个重音都当作切镜。复看闪光、同色硬切、渐隐、甩镜和低置信点。手动改某一镜时长后重新累计起点，检查总时长。只交付模板时同时给出简短镜头表及不确定点。
- 浏览器在「模板」中可打开模板、读取当前分镜、修正时长与入场方式，或导出无原始媒体的模板。导入参考片不会改动原草稿。

## 套用及渲染

~~~text
C make work/rhythm.json --media shot1.mp4 shot2.mp4 shot3.png --titles work/titles.txt --name 新片 -o work/edit.mu6.json
C validate work/edit.mu6.json
C desk work/edit.mu6.json -o outputs/代码视频.html
C render work/edit.mu6.json -o work/cut.mp4
~~~

- 每行文案对应一个镜头，素材按顺序铺入，不足会循环。正式制作优先裁出不同的镜头与动作，避免重复。媒体使用短的 H.264 MP4、WebM、JPEG、PNG、WebP。不要直接嵌入整套长片。make 单次最多 200 MiB 源文件，嵌入时间线的工程上限 320 MiB，浏览器内存不足时分段输出。检查所有素材入点和可用长度，超过末帧的部分会停帧。没有媒体时先用色块和文字排版，不能将占位镜头当成成片。
- MU6-TEMPLATE 只存剪辑参数。MU6-PACK 的 film 是声明式场景代码，data 按素材编号存放媒体。每个 scene 有 duration、bg、transition 和从底到顶的 layers。图层 type 支持 media、text、number、chart、line、shape。单位为位置与宽高占画面百分比、字号占短边百分比、时间为当前镜头内秒数。层上 start、end 控制出现与消失。keys 以 t 严格递增，属性支持 x、y、w、h、rotation、size、scale、value、opacity，缓动可选 linear、smooth、in、out、hold。例子如下。
~~~json
[{"t":0,"x":12,"opacity":0,"ease":"linear"},{"t":0.45,"x":32,"opacity":1,"ease":"out"}]
~~~
- 修改时优先改 film 中目标图层对应字段。图层已有关键帧时检查相应字段是否受 keys 控制。计数器的 value、柱图与折线的 values 分别可编，保持业务数据一致。打开「源代码」编辑 JSON 后点「应用代码」。只导出 JSON 时不附素材，独立移交用「保存工程」或「导出独立网页」。禁止执行用户提供的任意脚本。单个工程时长最多 20 分钟、300 个镜头、每镜 60 个图层，先用短样片确认浏览器编码器及内存支持目标规格。
- 浏览器导出无声 V1。C render 产出 MP4、同名 .shots.json 切点表和 .mu6-manifest.json 校验值。需合成已有授权音频的预览可带 --audio mix.wav。默认按 H.264 导出 SDR，推荐 1920×1080 或 1080×1920。按制作要求独立准备配音、音效、音乐，不复制参考片配乐。核对首中尾帧、镜头数、关键帧插值、转场和数据。

## 接入原时间线

~~~text
P outputs/工程 --video work/cut.mp4 --shots work/cut.shots.json --no-voice --cues work/cues.json --prepare --link
ML plan outputs/工程 work/已复核音效.json
C attach work/edit.mu6.json -o outputs/工程
~~~

- 按 production.md 区分 --voice 和 --no-voice，上例是无旁白版。未获准写剪映或只需本地样片时使用 --local。attach 绑定同一来源、尺寸、时长及帧率对应的可编辑工程，刷新页面，不增修订号。核对 V1 确由这份代码产出。画面图层在沐光编辑，剪映内按镜头切开的主画面与独立声音轨可继续精剪。不能声称普通 MP4 能自动还原每个文字和三维模型。
- 「送到时间线试放」在同一页面临时替换画面并保留原声音轨，需时长匹配。刷新或还原 V1 后取消。永久修改时让用户直接发修改要求或保存过的新工程，先读取当前工程、版本及对应源文件，保留旧版。已有工程参照 revisions.md 先核对手工修改。
~~~text
R context outputs/工程
C revise work/改数值.mu6.json -o outputs/工程 --id 对应项目ID --rev 当前修订号
~~~
- revise 要求工程已 attach、各镜头时长、画幅和帧率不变。对比新旧 scene 与关联素材，重新渲染主画面，再将受影响的镜头区间和相邻的叠化或推镜交由 V5 等时长换镜验收。输出会重新编码，图像不承诺逐像素相同。复验音轨、预览与写回状态。剪映打开时排队，格式不可读时保留本地版本及未写回修改单。禁止绕过保护。涉及增删镜头或重排时间的任务应重新对齐音轨，保留原稿并明确告知同步边界。
- 开发验证运行 tests/studio6.py。用合成参考片及短脉冲检查切点、模板复用、关键帧和局部重渲染。不要把客户文件放入测试目录或公共仓库。

