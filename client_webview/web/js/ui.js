/**
 * 界面通用组件：轻提示（toast）、顶部错误悬浮窗与右键菜单。
 */
import { $ } from "./util.js";

let toastContainer = null;
let noticeStack = null;
let contextMenu = null;

/* ============================================================
   顶部错误悬浮窗
   错误比普通提示更需要被看见，所以单独放在屏幕上方：
   卡片式浮层 + 可手动关闭，最多同时堆叠 3 条。
   ============================================================ */

// 同时保留的悬浮窗数量上限，超出后自动关掉最早的一条
const NOTICE_MAX = 3;
// 错误默认停留时长（毫秒）：比底部轻提示长，留给用户读完错误详情
const NOTICE_DURATION = 5200;

// 每条悬浮窗的自动关闭定时器；WeakMap 不阻止节点被回收
const noticeTimers = new WeakMap();

/**
 * 关闭一条错误悬浮窗（带退出动画）
 * @param {HTMLElement} notice 悬浮窗节点
 */
function dismissNotice(notice) {
  clearTimeout(noticeTimers.get(notice));
  noticeTimers.delete(notice);
  if (!notice.isConnected || notice.classList.contains("is-leaving")) return;
  notice.classList.add("is-leaving");
  setTimeout(() => notice.remove(), 180);
}

/**
 * 为悬浮窗设置自动关闭定时器
 * @param {HTMLElement} notice 悬浮窗节点
 * @param {number} duration 停留时长（毫秒）
 */
function scheduleDismiss(notice, duration) {
  clearTimeout(noticeTimers.get(notice));
  if (duration <= 0) return;
  noticeTimers.set(
    notice,
    setTimeout(() => dismissNotice(notice), duration),
  );
}

/**
 * 在屏幕上方弹出错误悬浮窗
 * @param {string} message 错误文案
 * @param {number} duration 停留时长（毫秒），传 0 表示不自动关闭
 * @returns {HTMLElement|null} 生成的悬浮窗节点
 */
export function showErrorNotice(message, duration = NOTICE_DURATION) {
  if (!noticeStack) noticeStack = $("#notice-stack");
  if (!noticeStack) return null;

  const text = String(message ?? "").trim() || "未知错误";

  // 同一条错误重复触发时只重置计时，避免堆出一串一样的卡片
  const existing = Array.from(noticeStack.children).find(
    (node) => node.dataset.text === text && !node.classList.contains("is-leaving"),
  );
  if (existing) {
    existing.dataset.duration = String(duration);
    scheduleDismiss(existing, duration);
    return existing;
  }

  const notice = document.createElement("div");
  notice.className = "notice";
  notice.dataset.type = "error";
  notice.dataset.text = text;
  notice.dataset.duration = String(duration);
  notice.setAttribute("role", "alert");

  const icon = document.createElement("span");
  icon.className = "notice-icon";
  icon.setAttribute("aria-hidden", "true");
  icon.textContent = "!";

  const body = document.createElement("div");
  body.className = "notice-body";

  const title = document.createElement("p");
  title.className = "notice-title";
  title.textContent = "出错了";

  const desc = document.createElement("p");
  desc.className = "notice-text";
  desc.textContent = text;

  body.append(title, desc);

  const close = document.createElement("button");
  close.type = "button";
  close.className = "notice-close";
  close.setAttribute("aria-label", "关闭错误提醒");
  close.textContent = "×";
  close.addEventListener("click", () => dismissNotice(notice));

  // 鼠标停在悬浮窗上时暂停倒计时，移开后再按原时长重新计时
  notice.addEventListener("mouseenter", () => clearTimeout(noticeTimers.get(notice)));
  notice.addEventListener("mouseleave", () =>
    scheduleDismiss(notice, Number(notice.dataset.duration) || 0),
  );

  notice.append(icon, body, close);
  noticeStack.appendChild(notice);

  // 超出上限时先关掉最早的一条，保持屏幕上方始终清爽
  const alive = Array.from(noticeStack.children).filter(
    (node) => !node.classList.contains("is-leaving"),
  );
  if (alive.length > NOTICE_MAX) {
    alive.slice(0, alive.length - NOTICE_MAX).forEach(dismissNotice);
  }

  scheduleDismiss(notice, duration);
  return notice;
}

/**
 * 显示一条轻提示；错误类型改为在屏幕上方弹出悬浮窗
 * @param {string} message 提示文案
 * @param {"info"|"success"|"error"|"warn"} type 类型
 * @param {number} duration 显示时长（毫秒）
 */
export function showToast(message, type = "info", duration = 2400) {
  // 错误统一走顶部悬浮窗，普通提示仍用底部轻提示，位置区分开更不容易漏看
  if (type === "error") {
    showErrorNotice(message, Math.max(duration, 4200));
    return;
  }

  if (!toastContainer) toastContainer = $("#toast-container");
  if (!toastContainer) return;

  const toast = document.createElement("div");
  toast.className = "toast";
  toast.dataset.type = type;
  toast.textContent = message;
  toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.classList.add("is-leaving");
    setTimeout(() => toast.remove(), 200);
  }, duration);
}

/**
 * 在指定坐标弹出右键菜单
 * @param {number} x 视口横坐标
 * @param {number} y 视口纵坐标
 * @param {Array<{label: string, danger?: boolean, onClick: Function}>} items 菜单项
 */
export function showContextMenu(x, y, items) {
  if (!contextMenu) contextMenu = $("#context-menu");
  if (!contextMenu) return;

  contextMenu.innerHTML = "";
  items.forEach((item) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `ctx-item${item.danger ? " ctx-danger" : ""}`;
    button.textContent = item.label;
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      hideContextMenu();
      item.onClick?.();
    });
    contextMenu.appendChild(button);
  });

  contextMenu.hidden = false;

  // 先显示再测量宽高，保证菜单不会超出窗口边界
  const rect = contextMenu.getBoundingClientRect();
  const margin = 8;
  const left = Math.min(x, window.innerWidth - rect.width - margin);
  const top = Math.min(y, window.innerHeight - rect.height - margin);
  contextMenu.style.left = `${Math.max(margin, left)}px`;
  contextMenu.style.top = `${Math.max(margin, top)}px`;
}

/** 隐藏右键菜单 */
export function hideContextMenu() {
  if (!contextMenu) contextMenu = $("#context-menu");
  if (contextMenu) contextMenu.hidden = true;
}

// 点击其它区域 / 滚动时收起菜单
document.addEventListener("click", hideContextMenu);
document.addEventListener("contextmenu", (event) => {
  // 表格行会自行阻止默认行为，其余区域统一收起菜单
  if (!event.target.closest(".app-table tbody tr")) hideContextMenu();
});
window.addEventListener("blur", hideContextMenu);
window.addEventListener("resize", hideContextMenu);