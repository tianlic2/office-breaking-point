# 忍无可忍 · 明天再说

**[开始网页试玩](https://tianlic2.github.io/office-breaking-point/)**　·　第一章　·　单人第一人称游戏

上海，17:57。离下班只剩三分钟，电影票已经揣在手里。同事抱着又一摞文件，朝你的工位走来。

![建筑事务所南翼的设计二组](docs/studio.png)

## 选择玩法

| 按键 | 模式 | 开局 |
| --- | --- | --- |
| Enter | 明天再说 | 从工位出发，走到电梯厅回应总监。剧情中通过经验解锁武器。 |
| X | 办公室躲猫猫 | 找出 18 名同事。留意隔断后的脚步、低语和桌下的动静。 |
| G | 自由解压 | 九件近战武器全部开放，自由探索办公室。 |
| Q | 到点打卡 | 60 秒内尝试完成投掷、损坏显示器和打破隔断三项挑战。 |

沿主通道背向电梯走到底，经过「南翼 · 设计二组」可以进入临江讨论区、员工茶歇区和材料室。穿过项目评审室与出图室，沿内走廊可以回到原办公室。

## 操作

推荐使用支持 WebGL 2 的桌面浏览器和键鼠。点击画面进入鼠标控制，Esc 释放鼠标。若浏览器未锁定鼠标，可按住左键拖动视角。

| 输入 | 动作 |
| --- | --- |
| WASD、Shift、空格、C | 行走、奔跑、起身或跳跃、蹲下 |
| 左键 / 右键，或 J / K | 轻击 / 重击 |
| 1–9 或滚轮 | 选择已解锁的武器 |
| E、G | 互动或拾取、投掷 |
| T、F | 看表、握尺或检视特殊武器 |
| H、M、R | 切换界面、切换声音、重置 |

## 在本机运行

下载并解压项目，安装 Python 3 后在项目根目录运行 `python3 serve.py`。Windows 可运行 `py -3 serve.py`。启动器仅监听本机地址并打开浏览器，关闭终端即可停止。游戏的脚本、贴图、音效和物理引擎都在本仓库，运行时无需安装 npm 依赖。

## 技术与素材

- 渲染使用 [Three.js r184](vendor/LICENSE)，包含 RoundedBoxGeometry。刚体模拟使用 [Rapier 3D 0.12.0](vendor/RAPIER-LICENSE)。
- 上海窗景、项目图纸和人物贴图由图像生成工具辅助制作。游戏音效使用 Sound 拟音及合成声线。
- 第一人称动作与同事动作包含来自 [CMU Graphics Lab](http://mocap.cs.cmu.edu/) 的真人动捕，经 Bruce Hahne 转换为 BVH，再针对游戏骨架重定向。仓库收录游戏使用的烘焙曲线。[转换说明](https://github.com/una-dinosauria/cmu-mocap/blob/09a07f54f3bbb58797325f009282d0b2048a2871/READMEFIRST.txt) · [近战动作来源](credits/mocap.json) · [人物动作来源](credits/acting.json)

The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.
