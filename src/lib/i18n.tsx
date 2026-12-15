"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useSite } from "@/hooks/use-site";

export type Locale = "zh-CN" | "en-US";

type Dict = Record<string, string>;

const ZH: Dict = {
  "nav.upload": "上传",
  "nav.browse": "图库",
  "nav.files": "文件",
  "nav.visitors": "访客",
  "nav.settings": "设置",
  "nav.admin": "已登录管理员",
  "nav.logout": "退出登录",
  "nav.login": "管理登录",
  "nav.theme": "切换主题",
  "nav.language": "切换语言",
  "theme.label": "主题",
  "theme.light": "浅色",
  "theme.dark": "深色",
  "theme.system": "跟随系统",
  "footer.more": "项目主页",
  "common.copy": "复制",
  "common.copyLink": "复制链接",
  "common.copied": "已复制",
  "common.open": "打开",
  "common.save": "保存",
  "common.cancel": "取消",
  "common.delete": "删除",
  "common.confirm": "确认",
  "common.search": "搜索",
  "common.loading": "加载中…",
  "common.retry": "重试",
  "common.close": "关闭",
  "common.done": "完成",
  "upload.title": "上传文件",
  "upload.desc": "拖放、选择或粘贴文件，上传后即可复制链接",
  "upload.drop": "拖放文件到此处",
  "upload.dropHint": "也可直接粘贴剪贴板里的截图；拖入文件夹会保留内部目录结构",
  "upload.pickFiles": "选择文件",
  "upload.modeFiles": "本地文件",
  "upload.modeFetch": "链接转存",
  "upload.modeExternal": "登记外链",
  "upload.fetchDesc": "把远程链接的内容下载一份，转存到自己的空间，得到由本站托管的链接",
  "upload.fetchSuccess": "已加入上传队列",
  "upload.fetchFailed": "无法获取该链接的内容",
  "upload.pickFolder": "选择文件夹",
  "upload.dropAria": "拖放文件到此处或点击选择",
  "upload.scanning": "正在读取文件夹…",
  "upload.dropActive": "松开即可加入上传队列",
  "upload.settings": "上传设置",
  "upload.queue": "上传队列",
  "upload.history": "最近上传",
  "upload.historyTitle": "上传历史（{n} 条）",
  "upload.fullscreen": "全屏查看",
  "upload.clearHistory": "清空记录",
  "upload.copyAll": "复制全部链接",
  "upload.retryFailed": "重试失败项",
  "upload.clearDone": "清除已完成",
  "upload.failed": "{n} 失败",
  "upload.items": "{n} 项",
  "upload.addToQueue": "加入队列",
  "upload.linksFound": "已识别 {n} 个有效链接",
  "upload.externalDesc": "仅登记链接，不下载文件内容，保留原始地址",
  "upload.fetch": "抓取",
  "upload.fetchAria": "通过链接上传",
  "upload.fetchPlaceholder": "粘贴图片链接，回车抓取",
  "upload.external": "外链模式",
  "upload.externalTitle": "登记外链",
  "upload.expirySupported": "支持设置有效期",
  "upload.modeLabel": "上传方式",
  "upload.copiedAll": "已复制全部链接",
  "upload.historyOpen": "查看全部",
  "files.title": "文件管理",
  "files.total": "共 {n} 个文件",
  "files.empty": "这里还没有文件",
  "files.loadMore": "加载更多",
  "files.tags": "标签",
  "files.aiTag": "AI 打标",
  "files.zip": "打包下载",
  "browse.title": "公开文件",
  "browse.dir": "文件夹",
  "browse.filesCount": "共 {n} 个文件",
  "visitors.title": "访客管理",
  "visitors.desc": "按来源 IP 统计上传次数，可直接禁止或恢复某个 IP 的上传权限",
  "visitors.ip": "IP 地址",
  "visitors.address": "归属地",
  "visitors.count": "上传次数",
  "visitors.allow": "允许上传",
  "settings.title": "系统设置",
  "settings.desc": "调整站点、上传、安全与系统行为，修改后需点击保存生效",
  "settings.status": "系统状态",
  "settings.upload": "上传设置",
  "settings.security": "安全设置",
  "settings.page": "页面设置",
  "settings.ai": "AI 设置",
  "settings.others": "其它设置",
  "login.title": "管理员登录",
  "login.user": "用户名",
  "login.pass": "密码",
  "login.submit": "登录",
};

const EN: Dict = {
  "nav.upload": "Upload",
  "nav.browse": "Gallery",
  "nav.files": "Files",
  "nav.visitors": "Visitors",
  "nav.settings": "Settings",
  "nav.admin": "Signed in as admin",
  "nav.logout": "Sign out",
  "nav.login": "Admin sign in",
  "nav.theme": "Theme",
  "nav.language": "Language",
  "theme.label": "Theme",
  "theme.light": "Light",
  "theme.dark": "Dark",
  "theme.system": "System",
  "footer.more": "Project home",
  "common.copy": "Copy",
  "common.copyLink": "Copy link",
  "common.copied": "Copied",
  "common.open": "Open",
  "common.save": "Save",
  "common.cancel": "Cancel",
  "common.delete": "Delete",
  "common.confirm": "Confirm",
  "common.search": "Search",
  "common.loading": "Loading…",
  "common.retry": "Retry",
  "common.close": "Close",
  "common.done": "Done",
  "upload.title": "Upload files",
  "upload.desc": "Drop, pick or paste files, then copy the links",
  "upload.drop": "Drop files here",
  "upload.dropHint": "You can also paste a screenshot; dropped folders keep their structure",
  "upload.pickFiles": "Choose files",
  "upload.modeFiles": "Local files",
  "upload.modeFetch": "Fetch from URL",
  "upload.modeExternal": "Register links",
  "upload.fetchDesc": "Download the remote file once and store your own copy on this site",
  "upload.fetchSuccess": "Added to the upload queue",
  "upload.fetchFailed": "Could not fetch this link",
  "upload.pickFolder": "Choose folder",
  "upload.dropAria": "Drop files here or click to choose",
  "upload.scanning": "Reading folder…",
  "upload.dropActive": "Release to add to the queue",
  "upload.settings": "Upload settings",
  "upload.queue": "Upload queue",
  "upload.history": "Recent uploads",
  "upload.historyTitle": "Upload history ({n})",
  "upload.fullscreen": "Fullscreen",
  "upload.clearHistory": "Clear history",
  "upload.copyAll": "Copy all links",
  "upload.retryFailed": "Retry failed",
  "upload.clearDone": "Clear finished",
  "upload.failed": "{n} failed",
  "upload.items": "{n} items",
  "upload.addToQueue": "Add to queue",
  "upload.linksFound": "{n} valid links detected",
  "upload.externalDesc": "Only register links, keep the original address",
  "upload.fetch": "Fetch",
  "upload.fetchAria": "Upload via link",
  "upload.fetchPlaceholder": "Paste an image link and press Enter",
  "upload.external": "External link mode",
  "upload.externalTitle": "Register links",
  "upload.expirySupported": "Expiry supported",
  "upload.modeLabel": "Upload method",
  "upload.copiedAll": "All links copied",
  "upload.historyOpen": "View all",
  "files.title": "File manager",
  "files.total": "{n} files in total",
  "files.empty": "No files yet",
  "files.loadMore": "Load more",
  "files.tags": "Tags",
  "files.aiTag": "AI tagging",
  "files.zip": "Download as ZIP",
  "browse.title": "Public files",
  "browse.dir": "Folders",
  "browse.filesCount": "{n} files",
  "visitors.title": "Visitors",
  "visitors.desc": "Upload counts per IP; block or restore an IP instantly",
  "visitors.ip": "IP address",
  "visitors.address": "Location",
  "visitors.count": "Uploads",
  "visitors.allow": "Allow upload",
  "settings.title": "Settings",
  "settings.desc": "Tune site, upload, security and system behavior; save to apply",
  "settings.status": "Status",
  "settings.upload": "Upload",
  "settings.security": "Security",
  "settings.page": "Page",
  "settings.ai": "AI",
  "settings.others": "Others",
  "login.title": "Admin sign in",
  "login.user": "Username",
  "login.pass": "Password",
  "login.submit": "Sign in",
};

const DICTS: Record<Locale, Dict> = { "zh-CN": ZH, "en-US": EN };
const STORAGE_KEY = "locale";

type TFunc = (key: string, vars?: Record<string, string | number>) => string;

interface Ctx {
  locale: Locale;
  setLocale: (l: Locale) => void;
  t: TFunc;
}

const I18nContext = createContext<Ctx | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("zh-CN");
  const [touched, setTouched] = useState(false);
  const { config } = useSite();

  // 本地存过就按本地；否则跟随后台「默认语言」设置
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "en-US" || saved === "zh-CN") {
      setLocaleState(saved);
      document.documentElement.lang = saved;
      setTouched(true);
    }
  }, []);

  useEffect(() => {
    if (touched) return;
    const preset = config?.defaultLanguage;
    if (preset === "en") {
      setLocaleState("en-US");
      document.documentElement.lang = "en-US";
    } else if (preset === "zh-CN") {
      setLocaleState("zh-CN");
      document.documentElement.lang = "zh-CN";
    }
  }, [config?.defaultLanguage, touched]);

  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l);
    setTouched(true);
    localStorage.setItem(STORAGE_KEY, l);
    document.documentElement.lang = l;
  }, []);

  const t = useCallback<TFunc>(
    (key, vars) => {
      const dict = DICTS[locale];
      let text = dict[key] ?? DICTS["zh-CN"][key] ?? key;
      if (vars) {
        for (const [k, v] of Object.entries(vars)) text = text.replaceAll(`{${k}}`, String(v));
      }
      return text;
    },
    [locale],
  );

  const value = useMemo(() => ({ locale, setLocale, t }), [locale, setLocale, t]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): Ctx {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n 必须在 I18nProvider 内使用");
  return ctx;
}