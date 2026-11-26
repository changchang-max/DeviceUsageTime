/**
 * 通用工具函数：DOM 选取与数字格式化。
 */

/**
 * 选取单个元素
 * @param {string} selector CSS 选择器
 * @param {ParentNode} scope 查找范围，默认 document
 * @returns {HTMLElement|null}
 */
export const $ = (selector, scope = document) => scope.querySelector(selector);

/**
 * 选取全部元素并转成数组
 * @param {string} selector CSS 选择器
 * @param {ParentNode} scope 查找范围，默认 document
 * @returns {HTMLElement[]}
 */
export const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));

/**
 * 数字千分位格式化
 * @param {number} value 数值
 * @returns {string} 例如 12345 -> "12,345"
 */
export function formatNumber(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return "0";
  return number.toLocaleString("zh-CN");
}

/**
 * 把文本写入系统剪贴板
 *
 * 优先使用异步剪贴板 API（需要安全上下文，pywebview 的本机静态服务满足该条件）；
 * 权限被拒或内核过旧时退回「临时文本框 + execCommand」的老方案，保证按钮总有反馈。
 *
 * @param {string} text 需要复制的文本
 * @returns {Promise<boolean>} true 表示已成功写入剪贴板
 */
export async function copyText(text) {
  if (!text) return false;

  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (error) {
      // 无权限时继续走降级方案
      console.warn("[util] 异步剪贴板不可用，改用降级方案：", error?.message || error);
    }
  }

  try {
    const holder = document.createElement("textarea");
    holder.value = text;
    holder.setAttribute("readonly", "");
    holder.style.position = "fixed";
    holder.style.top = "-1000px";
    holder.style.opacity = "0";
    document.body.appendChild(holder);
    holder.select();
    const copied = document.execCommand("copy");
    document.body.removeChild(holder);
    return copied;
  } catch (error) {
    console.warn("[util] 复制到剪贴板失败：", error?.message || error);
    return false;
  }
}