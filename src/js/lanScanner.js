/**
 * 扫描本地网段寻找开启指定端口的主机
 * 该模块运行在主进程或启用nodeIntegration的环境。由于渲染进程是隔离的，建议在主进程封装IPC调用。
 */
const ps = require('portscanner');
const os = require('os');

/**
 * 获取本机的IPv4网段前缀，例如 192.168.1.
 */
function getLocalPrefix() {
  const ifaces = os.networkInterfaces();
  const ipv4 = Object.values(ifaces).flat().find(i => i && i.family === 'IPv4' && !i.internal);
  if (!ipv4 || !ipv4.address) return null;
  const addr = ipv4.address;
  return addr.slice(0, addr.lastIndexOf('.') + 1);
}

/**
 * 并发扫描 prefix1-254 的指定端口
 * @param {number} port 端口，如 80/443/8080
 * @param {number} [concurrency=50] 并发度
 * @returns {Promise<string[]>} 开放主机IP数组
 */
async function scanPortOnSubnet(port, concurrency = 50) {
  const prefix = getLocalPrefix();
  if (!prefix) return [];

  const tasks = [];
  for (let i = 1; i <= 254; i++) {
    const host = `${prefix}${i}`;
    tasks.push(ps.checkPortStatus(port, host).then(status => (status === 'open' ? host : null)).catch(() => null));
  }

  const results = await Promise.all(tasks);
  return results.filter(Boolean);
}

/**
 * 扫描常见WebSocket端口集合并组合结果
 * @returns {Promise<string[]>} 返回可用的 ws://ip:port/ws 候选（路径/ws 需按你的服务约定调整）
 */
async function scanWebSocketCandidates() {
  // 可按需扩展：80, 443, 3000, 8000, 8080, 9000, 1880...
  const ports = [80, 443,444, 8080, 8000, 3000, 9000];
  const scans = await Promise.all(ports.map(p => scanPortOnSubnet(p).then(ips => ips.map(ip => ({ ip, port: p })))));
  const pairs = scans.flat();
  // 默认给出 /ws 路径，443 假定 wss，其他 ws
  const urls = pairs.map(({ ip, port }) => {
    const isTls = port === 443;
    const proto = isTls ? 'wss' : 'ws';
    const defaultPath = '/ws';
    const hostPort = (port === 80 || port === 443) ? ip : `${ip}:${port}`;
    return `${proto}://${hostPort}${defaultPath}`;
  });
  return Array.from(new Set(urls));
}

module.exports = { scanPortOnSubnet, scanWebSocketCandidates };