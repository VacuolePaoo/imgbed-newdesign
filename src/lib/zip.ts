/**
 * 浏览器端 ZIP 打包（store 模式，无第三方依赖）
 * 只做无压缩打包，兼容中文名（UTF-8 + general purpose bit 11）
 */

export interface ZipEntry {
  name: string;
  url: string;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) crc = CRC_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function dosDateTime(d = new Date()): { time: number; date: number } {
  const time = (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2);
  const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  return { time, date };
}

function encodeName(name: string): Uint8Array {
  return new TextEncoder().encode(name);
}

function u16(v: number): number[] {
  return [v & 0xff, (v >>> 8) & 0xff];
}

function u32(v: number): number[] {
  return [v & 0xff, (v >>> 8) & 0xff, (v >>> 16) & 0xff, (v >>> 24) & 0xff];
}

/** 已去重的文件名：重名自动追加序号 */
function uniqueName(name: string, used: Set<string>): string {
  if (!used.has(name)) {
    used.add(name);
    return name;
  }
  const dot = name.lastIndexOf(".");
  const base = dot > 0 ? name.slice(0, dot) : name;
  const ext = dot > 0 ? name.slice(dot) : "";
  let i = 1;
  let candidate = `${base}(${i})${ext}`;
  while (used.has(candidate)) {
    i++;
    candidate = `${base}(${i})${ext}`;
  }
  used.add(candidate);
  return candidate;
}

/** 逐个拉取文件并打包，返回最终 Blob */
export async function buildZip(entries: ZipEntry[], onProgress?: (done: number, total: number) => void): Promise<Blob> {
  const chunks: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  const used = new Set<string>();
  const { time, date } = dosDateTime();
  let offset = 0;
  let done = 0;

  for (const entry of entries) {
    const res = await fetch(entry.url, { credentials: "include" });
    if (!res.ok) throw new Error(`下载失败：${entry.name}（HTTP ${res.status}）`);
    const data = new Uint8Array(await res.arrayBuffer());
    const nameBytes = encodeName(uniqueName(entry.name, used));
    const crc = crc32(data);

    const local = new Uint8Array([
      ...u32(0x04034b50),
      ...u16(20), // version needed
      ...u16(0x0800), // UTF-8
      ...u16(0), // store
      ...u16(time),
      ...u16(date),
      ...u32(crc),
      ...u32(data.length),
      ...u32(data.length),
      ...u16(nameBytes.length),
      ...u16(0),
      ...nameBytes,
    ]);
    chunks.push(local, data);

    central.push(
      new Uint8Array([
        ...u32(0x02014b50),
        ...u16(20),
        ...u16(20),
        ...u16(0x0800),
        ...u16(0),
        ...u16(time),
        ...u16(date),
        ...u32(crc),
        ...u32(data.length),
        ...u32(data.length),
        ...u16(nameBytes.length),
        ...u16(0),
        ...u16(0),
        ...u16(0),
        ...u16(0),
        ...u32(0),
        ...u32(offset),
        ...nameBytes,
      ]),
    );

    offset += local.length + data.length;
    done++;
    onProgress?.(done, entries.length);
  }

  const centralSize = central.reduce((n, c) => n + c.length, 0);
  const end = new Uint8Array([
    ...u32(0x06054b50),
    ...u16(0),
    ...u16(0),
    ...u16(entries.length),
    ...u16(entries.length),
    ...u32(centralSize),
    ...u32(offset),
    ...u16(0),
  ]);

  return new Blob([...chunks, ...central, end] as unknown as BlobPart[], { type: "application/zip" });
}

/** 打包并触发浏览器下载 */
export async function downloadZip(entries: ZipEntry[], zipName: string, onProgress?: (done: number, total: number) => void): Promise<void> {
  const blob = await buildZip(entries, onProgress);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = zipName.endsWith(".zip") ? zipName : `${zipName}.zip`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}