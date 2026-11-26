/**
 * pywebview 桥接封装。
 *
 * pywebview 会把 Python 端 WebApi 的公开方法注入到 window.pywebview.api，
 * 这里统一做三件事：
 *   1. 等待桥接通道就绪（页面加载完成与 JS API 注入之间存在时间差）；
 *   2. 统一异常处理，返回 Promise；
 *   3. 所有数据都来自 Python 端真实采集，前端不内置任何模拟数据，
 *      桥接不可用时直接报错，避免界面上出现假数据。
 */

const BRIDGE_TIMEOUT = 8000;

let bridgePromise = null;

/**
 * 等待 window.pywebview.api 就绪
 * @returns {Promise<object>} pywebview 注入的 api 对象
 */
function waitForBridge() {
  if (bridgePromise) return bridgePromise;

  bridgePromise = new Promise((resolve, reject) => {
    if (window.pywebview && window.pywebview.api) {
      resolve(window.pywebview.api);
      return;
    }

    const startedAt = Date.now();
    const timer = setInterval(() => {
      if (window.pywebview && window.pywebview.api) {
        clearInterval(timer);
        resolve(window.pywebview.api);
      } else if (Date.now() - startedAt > BRIDGE_TIMEOUT) {
        clearInterval(timer);
        // 释放缓存的 Promise，允许后续调用重新等待（Python 端可能启动较慢）
        bridgePromise = null;
        reject(new Error("桥接通道未就绪，请通过 python main.py 启动"));
      }
    }, 40);

    window.addEventListener(
      "pywebviewready",
      () => {
        clearInterval(timer);
        if (window.pywebview && window.pywebview.api) resolve(window.pywebview.api);
      },
      { once: true }
    );
  });

  return bridgePromise;
}

/**
 * 调用 Python 端方法
 * @param {string} method 方法名（与 WebApi 中的 snake_case 名称一致）
 * @param {...any} args 参数
 * @returns {Promise<any>} Python 端返回的真实结果
 */
export function call(method, ...args) {
  return waitForBridge().then((bridge) => {
    const fn = bridge[method];
    if (typeof fn !== "function") {
      throw new Error(`接口不存在: ${method}`);
    }
    return fn(...args);
  });
}

/**
 * 初始化桥接：等待注入完成并做一次 ping 校验
 * @returns {Promise<object>} pywebview 注入的 api 对象
 * @throws {Error} 桥接不可用时抛出错误，由调用方决定如何提示
 */
export async function initBridge() {
  const bridge = await waitForBridge();
  await bridge.ping();
  return bridge;
}

/* ============================================================
   业务接口（与 Python WebApi 一一对应）
   ============================================================ */

export const api = {
  ping: () => call("ping"),
  getSnapshot: () => call("get_snapshot"),
  getSettings: () => call("get_settings"),
  setSort: (sortType) => call("set_sort", sortType),
  setAlias: (name, alias) => call("set_alias", name, alias),
  blockProcess: (name) => call("block_process", name),
  unblockProcess: (name) => call("unblock_process", name),
  getBlockedList: () => call("get_blocked_list"),
  login: (serverUrl, email, password) => call("login", serverUrl, email, password),
  logout: () => call("logout"),
  openForgotPassword: (serverUrl, email) => call("open_forgot_password", serverUrl, email),
  getObserveLink: () => call("get_observe_link"),
  setAutoStartup: (enabled) => call("set_auto_startup", enabled),
  listHistory: () => call("list_history"),
  loadHistory: (file) => call("load_history", file),
  backToToday: () => call("back_to_today"),
  openDataDir: () => call("open_data_dir"),
  confirmExit: (ok) => call("confirm_exit", ok),
};