import type { SoftwareItem, SoftwareCategory } from '@/types/software'
import { getCategories, getSoftwareList, checkApiHealth } from '@/api/software'

// 一次性导入所有图标（eager: true 表示立即加载）
const icons = import.meta.glob('@/assets/icons/*.{png,jpg,jpeg,svg,webp}', {
  eager: true,
  import: 'default',
})

// 辅助函数：根据文件名获取图标
const getIcon = (filename: string): string => {
  const path = `/src/assets/icons/${filename}`
  return (icons[path] as string) || ''
}

// 静态分类数据（作为fallback）
export const staticCategories: SoftwareCategory[] = [
  { id: 'all', name: '全部', icon: '📦' },
  { id: 'dev', name: '开发工具', icon: '💻' },
  { id: 'office', name: '办公软件', icon: '📄' },
  { id: 'media', name: '多媒体', icon: '🎬' },
  { id: 'system', name: '系统工具', icon: '🔧' },
  { id: 'network', name: '网络工具', icon: '🌐' },
  { id: 'design', name: '设计工具', icon: '🎨' },
]

// 导出静态分类（向后兼容）
export const categories = staticCategories

// 静态软件列表数据（作为fallback）
export const staticSoftwareList: SoftwareItem[] = [
  {
    id: 'vscode',
    name: 'Visual Studio Code',
    icon: getIcon('vscode.png'),
    description: '轻量级但功能强大的代码编辑器',
    fullDescription:
      'Visual Studio Code 是微软开发的免费开源代码编辑器，支持多种编程语言，拥有丰富的插件生态系统，内置 Git 集成、智能代码补全和调试功能。',
    category: ['dev'],
    links: [
      { label: '官方网站', url: 'https://code.visualstudio.com/' },
      { label: '下载页面', url: 'https://code.visualstudio.com/download' },
    ],
  },
  {
    id: 'chrome',
    name: 'Google Chrome',
    icon: getIcon('chrome-logo-m100.svg'),
    description: '快速、安全的网络浏览器',
    fullDescription:
      'Google Chrome 是由 Google 开发的免费网络浏览器，以其速度、安全性和简洁的界面而闻名。支持丰富的扩展程序，提供跨设备同步功能。',
    category: ['network'],
    links: [
      { label: '官方网站', url: 'https://www.google.com/chrome/' },
      { label: '下载页面', url: 'https://www.google.com/chrome/' },
    ],
  },
  {
    id: 'notion',
    name: 'Notion',
    icon: getIcon('notion.svg'),
    description: '一体化的工作空间和笔记应用',
    fullDescription:
      'Notion 是一个集笔记、知识库、数据表格、看板、日历等功能于一体的协作平台，适合个人和团队使用，支持丰富的内容类型和灵活的页面结构。',
    category: ['office'],
    links: [
      { label: '官方网站', url: 'https://www.notion.so/' },
      { label: '下载页面', url: 'https://www.notion.so/desktop' },
    ],
  },
  {
    id: 'potplayer',
    name: 'Pot Player',
    icon: getIcon('potplayer.jpg'),
    description: '适用于微软Windows操作系统的免费多媒体播放器',
    fullDescription:
      'PotPlayer 支持几乎所有现有的视频和音频格式，包括 3D：MKV、MOV、AVI、WMV、FLV、SWF、MP3、DAT、FLAC、M4V、MPG、DivX、MP4 等。它内置 DXVA 视频编解码器（H.265/HEVC、H.264/AVC、VC-1、MPEG2）。支持 32 位和 64 位 Windows 操作系统，包括 Windows XP、Windows Vista、Windows 7、Windows 8、Windows 8.1、Windows 10和Windows 11。',
    category: ['media'],
    links: [
      { label: '官方网站', url: 'https://potplayer.info/' },
      { label: '下载页面', url: 'https://potplayer.info/download/' },
    ],
  },
  {
    id: 'git',
    name: 'Git',
    icon: getIcon('git.png'),
    description: '分布式版本控制系统',
    fullDescription:
      'Git 是一个免费开源的分布式版本控制系统，用于跟踪源代码的变化，支持分支管理和协作开发。是现代软件开发的必备工具。',
    category: ['dev'],
    links: [
      { label: '官方网站', url: 'https://git-scm.com/' },
      { label: '下载页面', url: 'https://git-scm.com/downloads' },
    ],
  },
  {
    id: 'obs',
    name: 'OBS Studio',
    icon: getIcon('obs.png'),
    description: '免费开源的录屏和直播软件',
    fullDescription:
      'OBS Studio 是一款专业的视频录制和直播软件，支持多场景切换、音视频混合、实时特效等功能。完全免费且开源，被广泛用于游戏直播和视频制作。',
    category: ['media'],
    links: [
      { label: '官方网站', url: 'https://obsproject.com/' },
      { label: '下载页面', url: 'https://obsproject.com/download' },
    ],
  },
  {
    id: '7zip',
    name: '7-Zip',
    icon: getIcon('7z.png'),
    description: '高压缩比的文件压缩工具',
    fullDescription:
      '7-Zip 是一款免费开源的文件压缩软件，支持多种压缩格式，拥有高压缩比和快速的压缩速度。支持 AES-256 加密，提供命令行和图形界面。',
    category: ['system'],
    links: [
      { label: '官方网站', url: 'https://www.7-zip.org/' },
      { label: '下载页面', url: 'https://www.7-zip.org/download.html' },
    ],
  },
  {
    id: 'blender',
    name: 'Blender',
    icon: getIcon('blender.png'),
    description: '专业的 3D 创作套件',
    fullDescription:
      'Blender 是一款免费开源的 3D 创作软件，支持建模、雕刻、动画、渲染、合成和运动跟踪等功能。被广泛用于电影制作、游戏开发和视觉效果制作。',
    category: ['design', 'media'],
    links: [
      { label: '官方网站', url: 'https://www.blender.org/' },
      { label: '下载页面', url: 'https://www.blender.org/download/' },
    ],
  },
  {
    id: 'clash verge',
    name: 'Clash Verge',
    icon: getIcon('clashverge.webp'),
    description: '代理软件',
    fullDescription:
      'Clash Verge Rev 是目前最受欢迎的 Clash 桌面网络代理客户端。Clash Verge Rev 基于 Mihomo 内核，代理功能强大，界面简洁易用并且支持自定义主题，是一个功能全面并且操作方便的强大客户端。Clash Verge Rev 支持 Windows、macOS 以及 Linux。',
    category: ['network'],
    links: [
      { label: '官方网站', url: 'https://github.com/clash-verge-rev/clash-verge-rev' },
      { label: '下载页面', url: 'https://github.com/clash-verge-rev/clash-verge-rev/releases' },
    ],
  },
  {
    id: 'everything',
    name: 'Everything',
    icon: getIcon('Everything.png'),
    description: '基于名称快速定位文件和文件夹。',
    fullDescription:
      '"Everything" 是 Windows 上一款搜索引擎，它能够基于文件名快速定文件和文件夹位置。不像 Windows 内置搜索，"Everything" 默认显示电脑上每个文件和文件夹 (就如其名 "Everything")。您在搜索框输入的关键词将会筛选显示的文件和文件夹。',
    category: ['system'],
    links: [
      { label: '官方网站', url: 'https://www.voidtools.com/zh-cn/' },
      { label: '下载页面', url: 'https://www.voidtools.com/zh-cn/downloads/' },
    ],
  },
  {
    id: 'game',
    name: 'Game Cheats Manager',
    icon: getIcon('GameManager.png'),
    description: '管理单机游戏修改器',
    fullDescription:
      'Game Cheats Manager 为玩家提供了一个高效管理单机游戏修改器的一站式解决方案。它允许用户在一个便捷的位置浏览、下载和管理所有修改器。每个修改器，通常是一个独立的可执行文件，都可以通过应用程序直接启动或删除，从而简化您的游戏体验。',
    category: ['system'],
    links: [
      { label: '官方网站', url: 'https://github.com/dyang886/Game-Cheats-Manager' },
      { label: '下载页面', url: 'https://github.com/dyang886/Game-Cheats-Manager/releases' },
    ],
  },
  {
    id: 'geek',
    name: 'Geek',
    icon: getIcon('geek.png'),
    description: '卸载器',
    fullDescription: 'Geek Uninstaller 会在卸载后进行深度快速扫描，并清除所有残留文件。',
    category: ['system'],
    links: [
      { label: '官方网站', url: 'https://geekuninstaller.com/' },
      { label: '下载页面', url: 'https://geekuninstaller.com/download' },
    ],
  },
  {
    id: 'hiBitUninstaller',
    name: 'HiBit Uninstaller',
    icon: getIcon('hiBitUninstaller.png'),
    description: '高效的软件卸载与系统清理工具',
    fullDescription:
      'HiBit Uninstaller 是一款免费的系统工具，支持彻底卸载软件、清理残留文件和注册表项，还具备批量卸载、强制卸载及系统垃圾清理功能，帮助优化系统性能、释放磁盘空间。',
    category: ['system'],
    links: [
      { label: '官方网站', url: 'https://www.hibitsoft.ir/' },
      { label: '下载页面', url: 'https://www.hibitsoft.ir/Uninstaller.html' },
    ],
  },
  {
    id: 'navicatPremiumLite17',
    name: 'Navicat Premium Lite 17',
    icon: getIcon('navicatPremiumLite17.svg'),
    description: '轻量版多数据库管理工具',
    fullDescription:
      'Navicat Premium Lite 17 是一款轻量且实用的多数据库管理工具，支持连接 MySQL、PostgreSQL、SQL Server 等主流数据库，提供数据编辑、查询编写、数据导入导出及基础数据库管理功能，适合个人及小型团队日常使用。',
    category: ['dev'],
    links: [
      { label: '官方网站', url: 'https://www.navicat.com/' },
      { label: '下载页面', url: 'https://www.navicat.com/download/navicat-premium-lite' },
    ],
  },
  {
    id: 'neatDownloadManager',
    name: 'Neat Download Manager',
    icon: getIcon('neatDownloadManager.png'),
    description: '高速多线程下载管理工具',
    fullDescription:
      'Neat Download Manager 是一款免费的下载管理软件，支持多线程下载、断点续传、视频抓取及浏览器集成功能，能显著提升下载速度，同时兼容主流浏览器，可捕获各类文件及在线视频下载链接，操作简洁易用。',
    category: ['network'],
    links: [
      { label: '官方网站', url: 'https://www.neatdownloadmanager.com/index.php/en/' },
      { label: '下载页面', url: 'https://www.neatdownloadmanager.com/index.php/en/' },
    ],
  },
  {
    id: 'officeTool',
    name: 'Office Tool Plus',
    icon: getIcon('officeTool.png'),
    description: 'Office 安装与管理工具',
    fullDescription:
      'Office Tool Plus是一款免费的 Office 套件辅助工具，支持自定义安装、激活管理、组件修复及版本切换功能，适配 Office 2016 至 365 等多个版本，能灵活选择所需组件，简化安装流程并解决常见激活问题。',
    category: ['office'],
    links: [
      { label: '官方网站', url: 'https://otp.landian.vip/' },
      { label: '下载页面', url: 'https://otp.landian.vip/download.html' },
    ],
  },
  {
    id: 'pixPin',
    name: 'PixPin',
    icon: getIcon('pixPin.png'),
    description: '全能截图录屏与OCR工具',
    fullDescription:
      'PixPin 是一款免费无广告的全能屏幕处理工具，支持 Windows 和 macOS 双系统，整合截图、双向长截图、贴图置顶、OCR 离线文字识别、GIF/MP4 录屏、丰富标注等功能。具备智能窗口识别、自定义选区、边录边标、自动保存等特性，可满足办公学习、教程制作、自媒体创作等多场景需求，操作简洁且不占用过多系统资源。',
    category: ['office', 'media'],
    links: [
      { label: '官方网站', url: 'https://pixpin.cn/' },
      { label: '下载页面', url: 'https://pixpin.cn/' },
    ],
  },
  {
    id: 'qBittorrent',
    name: 'qBittorrent',
    icon: getIcon('qBittorrent.png'),
    description: '免费开源的 BitTorrent 客户端',
    fullDescription:
      'qBittorrent 是一款无广告、轻量高效的开源 BitTorrent 下载客户端，支持 Windows、macOS、Linux 多系统，具备种子搜索、批量下载、带宽限速、磁力链接解析、加密连接、远程控制等核心功能，同时提供简洁直观的界面和丰富的自定义选项，兼容主流 BT 协议，是替代商业下载工具的优质选择。',
    category: ['network'],
    links: [
      { label: '官方网站', url: 'https://www.qbittorrent.org/' },
      { label: '下载页面', url: 'https://www.qbittorrent.org/download' },
    ],
  },
  {
    id: 'windhawk',
    name: 'Windhawk',
    icon: getIcon('windhawk.png'),
    description: 'Windows 功能自定义与优化工具',
    fullDescription:
      'Windhawk 是一款免费开源的 Windows 系统增强工具，支持通过安装脚本（修改器）自定义系统功能、优化界面体验、修复系统问题，涵盖任务栏美化、窗口管理、右键菜单定制、性能调整等场景，兼容 Windows 10/11 系统，脚本可自由安装卸载，无需复杂配置即可个性化改造系统。',
    category: ['system'],
    links: [
      { label: '官方网站', url: 'https://windhawk.net/' },
      { label: '下载页面', url: 'https://windhawk.net/' },
    ],
  },
  {
    id: 'wizTree',
    name: 'WizTree',
    icon: getIcon('wizTree.png'),
    description: '高速磁盘空间分析工具',
    fullDescription:
      'WizTree 是一款免费高效的磁盘空间分析软件，支持 Windows 系统，采用 MFT 扫描技术，能瞬间扫描磁盘并可视化展示文件/文件夹占用空间，以树形结构和条形图呈现占用情况，支持按大小、类型排序，快速定位大文件和冗余数据，帮助高效清理磁盘、释放存储空间。',
    category: ['system'],
    links: [
      { label: '官方网站', url: 'https://diskanalyzer.com/' },
      { label: '下载页面', url: 'https://diskanalyzer.com/download' },
    ],
  },
  {
    id: 'sublimeText',
    name: 'Sublime Text',
    icon: getIcon('sublimeText.png'),
    description: '轻量高速的跨平台代码编辑器',
    fullDescription:
      'Sublime Text 是一款广受开发者喜爱的跨平台代码编辑器，支持 Windows、macOS、Linux 系统，以启动快速、运行流畅、功能强大著称。具备语法高亮、代码补全、多光标编辑、正则表达式搜索、自定义快捷键等核心功能，同时支持海量插件扩展（通过 Package Control），可适配各类编程语言开发需求，兼顾轻量性与扩展性，适合代码编写、文本编辑、脚本开发等多场景使用。',
    category: ['dev'],
    links: [
      { label: '官方网站', url: 'https://www.sublimetext.com/' },
      { label: '下载页面', url: 'https://www.sublimetext.com/download' },
    ],
  },
  {
    id: 'steam',
    name: 'Steam',
    icon: getIcon('steam.png'),
    description: '全球顶级数字游戏社交平台',
    fullDescription:
      'Steam（中文名：蒸汽平台）是 Valve 公司开发的全球最大综合性数字发行平台，2003年9月正式上线，支持 Windows、macOS、Linux、iOS、Android 多系统。平台拥有近3万款游戏，涵盖 AAA 大作、独立游戏等全品类，提供游戏购买、下载、自动更新、云存档同步等核心服务，同时集成社交互动、创意工坊、直播分享等多元功能。支持28种以上语言及35种货币结算，兼容100余种支付方式（含微信支付），并推出账号令牌、交易确认等安全防护机制。其 Steamworks 工具集为开发者提供游戏分发支持，Steam Deck 等硬件设备进一步拓展了 PC 游戏体验场景，截至2025年3月，平台同时在线用户已突破4100万。',
    category: ['gaming', 'social', 'distribution'],
    links: [
      { label: '官方网站', url: 'https://store.steampowered.com/' },
      { label: '下载页面', url: 'https://store.steampowered.com/about/' },
    ],
  },
]

// 导出静态软件列表（向后兼容）
export const softwareList = staticSoftwareList

// 动态获取数据的函数
let apiAvailable: boolean | null = null
let categoriesCache: SoftwareCategory[] | null = null
let softwareListCache: SoftwareItem[] | null = null

// 初始化：检查API可用性并加载数据
export async function initializeSoftwareData(): Promise<void> {
  try {
    // 检查API是否可用
    if (apiAvailable === null) {
      apiAvailable = await checkApiHealth()
    }

    if (apiAvailable) {
      // 从API获取数据
      const [apiCategories, apiSoftware] = await Promise.all([
        getCategories(),
        getSoftwareList(),
      ])

      if (apiCategories.length > 0) {
        // 添加"全部"分类
        categoriesCache = [{ id: 'all', name: '全部', icon: '📦' }, ...apiCategories]
      }

      if (apiSoftware.length > 0) {
        softwareListCache = apiSoftware
      }
    }
  } catch (error) {
    console.warn('Failed to load data from API, using static data:', error)
    apiAvailable = false
  }
}

// 获取分类列表（优先使用API数据）
export async function getCategoriesData(): Promise<SoftwareCategory[]> {
  if (categoriesCache === null) {
    await initializeSoftwareData()
  }
  return categoriesCache && categoriesCache.length > 0 ? categoriesCache : staticCategories
}

// 获取软件列表（优先使用API数据）
export async function getSoftwareListData(params?: {
  category?: string
  search?: string
}): Promise<SoftwareItem[]> {
  if (softwareListCache === null || apiAvailable) {
    // 如果API可用，每次都尝试获取最新数据
    if (apiAvailable) {
      try {
        const apiData = await getSoftwareList(params)
        if (apiData.length > 0) {
          return apiData
        }
      } catch (error) {
        console.warn('Failed to fetch from API, using cached data:', error)
      }
    }

    // 初始化缓存
    if (softwareListCache === null) {
      await initializeSoftwareData()
    }
  }

  // 使用缓存数据或静态数据
  let data = softwareListCache && softwareListCache.length > 0 ? softwareListCache : staticSoftwareList

  // 如果使用静态数据，需要手动过滤
  if (!apiAvailable && params) {
    if (params.category && params.category !== 'all') {
      data = data.filter((item) => item.category.includes(params.category!))
    }
    if (params.search) {
      const query = params.search.toLowerCase()
      data = data.filter(
        (item) =>
          item.name.toLowerCase().includes(query) ||
          item.description.toLowerCase().includes(query)
      )
    }
  }

  return data
}

// 刷新数据
export async function refreshSoftwareData(): Promise<void> {
  categoriesCache = null
  softwareListCache = null
  apiAvailable = null
  await initializeSoftwareData()
}
