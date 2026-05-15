import type { SalaryFormState } from "./types";

export const MONTHLY_DAYS = 21.75;

export function parseTimeToTodayMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(":").map(Number);
  return h * 60 + m;
}

export function getEffectiveDaily(form: SalaryFormState): number {
  const d = parseFloat(form.daily);
  if (!Number.isNaN(d) && d > 0) return d;
  const m = parseFloat(form.monthly);
  if (!Number.isNaN(m) && m > 0) return m / MONTHLY_DAYS;
  return NaN;
}

export function formatMoney(n: number): string {
  return n.toFixed(2);
}

export function pad(n: number): string {
  return String(n).padStart(2, "0");
}

export function isWeekdayLocal(d: Date): boolean {
  const w = d.getDay();
  return w !== 0 && w !== 6;
}

export function countWeekdaysBeforeTodayInMonth(now: Date): number {
  const y = now.getFullYear();
  const mo = now.getMonth();
  const todayDate = now.getDate();
  let n = 0;
  for (let day = 1; day < todayDate; day++) {
    if (isWeekdayLocal(new Date(y, mo, day))) n++;
  }
  return n;
}

export interface TickResult {
  earnedDisplay: string;
  statusText: string;
  statusClass: string;
  metaHtml: string;
  monthEarned: string;
  monthHint: string;
  showMonthStrip: boolean;
}

export function computeTick(form: SalaryFormState, now: Date = new Date()): TickResult {
  const startStr = form.start;
  const endStr = form.end;

  const emptyMonth = (): TickResult => ({
    earnedDisplay: "—",
    statusText: "请设置上下班时间",
    statusClass: "status before",
    metaHtml: "",
    monthEarned: "—",
    monthHint: "",
    showMonthStrip: false,
  });

  if (!startStr || !endStr) return emptyMonth();

  const startM = parseTimeToTodayMinutes(startStr);
  const endM = parseTimeToTodayMinutes(endStr);
  if (endM <= startM) {
    return {
      earnedDisplay: "—",
      statusText: "下班须晚于上班（同日）",
      statusClass: "status before",
      metaHtml: "若跨夜班次，可拆成两段或改成本地扩展版。",
      monthEarned: "—",
      monthHint: "",
      showMonthStrip: false,
    };
  }

  const dailyYuan = getEffectiveDaily(form);
  if (Number.isNaN(dailyYuan) || dailyYuan <= 0) {
    return {
      earnedDisplay: "0.00",
      statusText: "请填写日薪或月工资",
      statusClass: "status before",
      metaHtml: "",
      monthEarned: "—",
      monthHint: "",
      showMonthStrip: false,
    };
  }

  const nowM = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
  const workLen = endM - startM;
  const perMinute = dailyYuan / workLen;

  let earned = 0;
  let statusText = "";
  let statusClass = "status ";

  if (nowM < startM) {
    earned = 0;
    statusText = "未开始上班";
    statusClass += "before";
  } else if (nowM >= endM) {
    earned = dailyYuan;
    statusText = "今日班次已结束（计满日薪）";
    statusClass += "after";
  } else {
    earned = (nowM - startM) * perMinute;
    statusText = "上班中 · 按工时累计";
    statusClass += "working";
  }

  const timeStr = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  const derived =
    !Number.isNaN(parseFloat(form.daily)) && parseFloat(form.daily) > 0
      ? "使用填写的日薪"
      : `日薪由 月工资÷${MONTHLY_DAYS} 推算`;
  const metaHtml =
    `当前时间 <strong>${timeStr}</strong><br>班次 ${startStr}–${endStr}（${Math.round(workLen)} 分钟）<br>` +
    `${derived} · 约 <strong>${formatMoney(perMinute * 60)}</strong> 元/小时`;

  const priorWeekdays = countWeekdaysBeforeTodayInMonth(now);
  const monthTotal = priorWeekdays * dailyYuan + earned;
  const monthHint =
    `本月 1 日至昨日，已计 ${priorWeekdays} 个工作日 × 日薪，再加「今日已赚」；未扣法定节假日，仅供参考。`;

  return {
    earnedDisplay: formatMoney(earned),
    statusText,
    statusClass,
    metaHtml,
    monthEarned: formatMoney(monthTotal),
    monthHint,
    showMonthStrip: true,
  };
}
