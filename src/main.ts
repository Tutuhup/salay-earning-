import "./style.css";
import type { AppDataDocument, SalaryFormState } from "./types";
import { computeTick } from "./salary";
import { createAppStorage } from "./storage/storage";
import { createSupabaseBrowserClient } from "./storage/supabase";

const storage = createAppStorage();
const supabase = createSupabaseBrowserClient();

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const monthly = el<HTMLInputElement>("monthly");
const daily = el<HTMLInputElement>("daily");
const startInput = el<HTMLInputElement>("start");
const endInput = el<HTMLInputElement>("end");
const earnedEl = el<HTMLSpanElement>("earned");
const statusEl = el<HTMLDivElement>("status");
const metaEl = el<HTMLDivElement>("meta");
const monthStrip = el<HTMLDivElement>("monthStrip");
const monthEarnedEl = el<HTMLSpanElement>("monthEarned");
const monthEarnedHintEl = el<HTMLSpanElement>("monthEarnedHint");

const syncCard = el<HTMLDivElement>("syncCard");
const syncStatus = el<HTMLDivElement>("syncStatus");
const syncMsg = el<HTMLDivElement>("syncMsg");
const btnOtp = el<HTMLButtonElement>("btnOtp");
const btnSignOut = el<HTMLButtonElement>("btnSignOut");
const btnPull = el<HTMLButtonElement>("btnPull");
const btnExport = el<HTMLButtonElement>("btnExport");
const fileImport = el<HTMLInputElement>("fileImport");

let currentDoc: AppDataDocument;
let saveTimer: ReturnType<typeof setTimeout> | undefined;

function readForm(): SalaryFormState {
  return {
    monthly: monthly.value,
    daily: daily.value,
    start: startInput.value,
    end: endInput.value,
  };
}

function applyForm(doc: AppDataDocument): void {
  monthly.value = doc.form.monthly;
  daily.value = doc.form.daily;
  startInput.value = doc.form.start;
  endInput.value = doc.form.end;
}

function setSyncMessage(text: string): void {
  syncMsg.textContent = text;
}

function renderTick(): void {
  const r = computeTick(readForm());
  earnedEl.textContent = r.earnedDisplay;
  statusEl.textContent = r.statusText;
  statusEl.className = r.statusClass;
  metaEl.innerHTML = r.metaHtml;
  monthEarnedEl.textContent = r.monthEarned;
  monthEarnedHintEl.textContent = r.monthHint;
  monthStrip.hidden = !r.showMonthStrip;
}

async function refreshSyncUI(): Promise<void> {
  if (!supabase) {
    syncCard.hidden = true;
    return;
  }
  syncCard.hidden = false;
  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;
  if (user?.email) {
    syncStatus.textContent = `已登录：${user.email}（会话将用于读写 user_data 表）`;
    btnSignOut.hidden = false;
  } else {
    syncStatus.textContent = "未登录：数据仅保存在本机缓存，登录后可跨设备同步。";
    btnSignOut.hidden = true;
  }
}

function schedulePersist(): void {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    void (async () => {
      currentDoc = { ...currentDoc, form: readForm() };
      try {
        await storage.saveData(currentDoc);
        setSyncMessage("");
      } catch (e) {
        setSyncMessage(e instanceof Error ? e.message : "保存失败");
      }
    })();
  }, 450);
}

btnExport.addEventListener("click", () => {
  const json = storage.exportData();
  const blob = new Blob([json], { type: "application/json;charset=utf-8" });
  const a = document.createElement("a");
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  a.href = URL.createObjectURL(blob);
  a.download = `salary-data-${stamp}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
});

fileImport.addEventListener("change", () => {
  const file = fileImport.files?.[0];
  fileImport.value = "";
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const text = String(reader.result ?? "");
      storage.importData(text);
      void (async () => {
        currentDoc = (await storage.getData()) as AppDataDocument;
        applyForm(currentDoc);
        setSyncMessage("已从文件导入并写入本地缓存。");
        await refreshSyncUI();
        renderTick();
      })();
    } catch (e) {
      setSyncMessage(e instanceof Error ? e.message : "导入失败");
    }
  };
  reader.readAsText(file, "utf-8");
});

if (supabase) {
  btnOtp.addEventListener("click", () => {
    void (async () => {
      const email = window.prompt("请输入用于接收验证码的邮箱：");
      if (!email) return;
      setSyncMessage("正在发送验证码…");
      const { error } = await supabase.auth.signInWithOtp({ email: email.trim() });
      if (error) {
        setSyncMessage(error.message);
        return;
      }
      const token = window.prompt("请输入邮件中的 6 位验证码：");
      if (!token) {
        setSyncMessage("已取消登录。");
        return;
      }
      const { error: vErr } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: token.trim(),
        type: "email",
      });
      if (vErr) {
        setSyncMessage(vErr.message);
        return;
      }
      setSyncMessage("登录成功，正在合并云端与本地数据…");
      currentDoc = (await storage.getData()) as AppDataDocument;
      applyForm(currentDoc);
      await refreshSyncUI();
      renderTick();
    })();
  });

  btnSignOut.addEventListener("click", () => {
    void (async () => {
      await supabase.auth.signOut();
      setSyncMessage("已退出登录，继续使用本地缓存。");
      await refreshSyncUI();
    })();
  });

  btnPull.addEventListener("click", () => {
    void (async () => {
      setSyncMessage("正在拉取…");
      try {
        currentDoc = (await storage.getData()) as AppDataDocument;
        applyForm(currentDoc);
        setSyncMessage("已刷新。");
      } catch (e) {
        setSyncMessage(e instanceof Error ? e.message : "拉取失败");
      }
      renderTick();
    })();
  });

  supabase.auth.onAuthStateChange(() => {
    void refreshSyncUI();
  });
}

[monthly, daily, startInput, endInput].forEach((input) => {
  input.addEventListener("input", () => {
    schedulePersist();
    renderTick();
  });
  input.addEventListener("change", () => {
    schedulePersist();
    renderTick();
  });
});

void (async () => {
  currentDoc = (await storage.getData()) as AppDataDocument;
  applyForm(currentDoc);
  await refreshSyncUI();
  renderTick();
  setInterval(renderTick, 1000);
})();
