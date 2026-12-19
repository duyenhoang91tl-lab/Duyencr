document.addEventListener("DOMContentLoaded", load);
document.getElementById("save").addEventListener("click", save);
document.getElementById("reset").addEventListener("click", resetToDefault);
document.getElementById("aiProvider").addEventListener("change", updateAiProviderHint);
document.getElementById("toggleAiKey").addEventListener("click", () => {
  const inp = document.getElementById("aiApiKey");
  inp.type = inp.type === "password" ? "text" : "password";
});
document.getElementById("getAiKeyBtn").addEventListener("click", () => {
  const p = document.getElementById("aiProvider").value;
  if (AI_PROVIDER_SIGNUP_URL[p]) window.open(AI_PROVIDER_SIGNUP_URL[p], "_blank");
});
document.getElementById("testAiKeyBtn").addEventListener("click", testAiKey);

// Link trang dang ky lay API Key rieng cho tung nha cung cap — nut "🔗 Lay API Key" mo thang
// trang nay o tab moi, khong bat CS phai tu tim link trong doan hint dai.
const AI_PROVIDER_SIGNUP_URL = {
  gemini: "https://aistudio.google.com/apikey",
  groq: "https://console.groq.com/keys",
  cerebras: "https://cloud.cerebras.ai/",
  openrouter: "https://openrouter.ai/keys",
  openai: "https://platform.openai.com/api-keys"
};
const AI_PROVIDER_HINTS = {
  gemini: '🔗 Lấy API Key tại <a href="https://aistudio.google.com/apikey" target="_blank">aistudio.google.com/apikey</a> (đăng nhập bằng Google, miễn phí có giới hạn). Model mặc định: <code>gemini-flash-latest</code> (alias luôn trỏ tới bản Flash mới nhất — model cũ <code>gemini-2.0-flash</code> đã bị Google khai tử, không dùng được nữa).',
  groq: '🔗 Lấy API Key tại <a href="https://console.groq.com/keys" target="_blank">console.groq.com/keys</a> (miễn phí, giới hạn theo phút/ngày). Model mặc định: <code>openai/gpt-oss-120b</code>.',
  cerebras: '🔗 Lấy API Key tại <a href="https://cloud.cerebras.ai/" target="_blank">cloud.cerebras.ai</a> (đăng ký tài khoản, có gói miễn phí). Model mặc định: <code>gpt-oss-120b</code>.',
  openrouter: '🔗 Lấy API Key tại <a href="https://openrouter.ai/keys" target="_blank">openrouter.ai/keys</a> (có model miễn phí, một số model tính phí theo dùng). Model mặc định: <code>google/gemma-2-9b-it:free</code>.',
  openai: '🔗 Lấy API Key tại <a href="https://platform.openai.com/api-keys" target="_blank">platform.openai.com/api-keys</a>. Model mặc định: <code>gpt-5.4-mini</code>.'
};
function updateAiProviderHint() {
  const p = document.getElementById("aiProvider").value;
  const box = document.getElementById("aiProviderHint");
  const getBtn = document.getElementById("getAiKeyBtn");
  document.getElementById("testAiKeyResult").innerText = ""; // doi Provider -> ket qua Kiem tra cu (neu co) khong con dung nua
  if (p && AI_PROVIDER_HINTS[p]) {
    box.innerHTML = AI_PROVIDER_HINTS[p];
    box.style.display = "";
    getBtn.style.display = AI_PROVIDER_SIGNUP_URL[p] ? "" : "none";
  } else {
    box.style.display = "none";
    getBtn.style.display = "none";
  }
}

// "Kiem tra Key" — goi 1 request that (khong luu) toi dung nha cung cap dang chon voi key
// dang go trong o, de CS TU biet ngay key co chay duoc hay khong (sai key/sai quyen/het
// quota/model bi doi ten...) TRUOC khi bam Luu, thay vi phai doi den luc tra loi khach that
// moi phat hien loi. Dung message TEST_AI_KEY rieng, KHONG dung chung voi FETCH_SUGGESTION
// that de tranh gui nham du lieu hoi thoai that trong luc chi dang thu key.
function testAiKey() {
  const provider = document.getElementById("aiProvider").value;
  const apiKey = document.getElementById("aiApiKey").value.trim();
  const model = document.getElementById("aiModel").value.trim();
  const btn = document.getElementById("testAiKeyBtn");
  const result = document.getElementById("testAiKeyResult");

  if (!provider) { result.innerHTML = '⚠️ Chọn Provider trước đã.'; result.style.color = "#b45309"; return; }
  if (!apiKey) { result.innerHTML = '⚠️ Dán API Key vào ô bên trên trước đã.'; result.style.color = "#b45309"; return; }

  btn.disabled = true;
  result.style.color = "#555";
  result.innerHTML = "⏳ Đang kiểm tra...";
  chrome.runtime.sendMessage({ type: "TEST_AI_KEY", payload: { provider, apiKey, model } }, (res) => {
    btn.disabled = false;
    if (res?.ok) {
      result.style.color = "#059669";
      result.innerHTML = "✅ Key hoạt động tốt! (" + escapeHtmlLite_(res.data?.reply || "") + ")";
    } else {
      result.style.color = "#dc2626";
      result.innerHTML = "❌ " + escapeHtmlLite_(res?.error || "Lỗi không rõ");
    }
  });
}
function escapeHtmlLite_(s) {
  return String(s || "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
}

function load() {
  chrome.storage.sync.get(null, (s) => {
    document.getElementById("useProducts").checked = !!s.useProducts;

    chrome.runtime.sendMessage({ type: "GET_GOLD_UNIT" }, (resp) => {
      const n = Number(resp?.ok ? resp.data : NaN);
      document.getElementById("goldUnitAmount").value = (n > 0) ? n : 350000;
    });

    document.getElementById("aiProvider").value = s.aiProvider || "";
    document.getElementById("aiApiKey").value = s.aiApiKey || "";
    document.getElementById("aiModel").value = s.aiModel || "";
    updateAiProviderHint();

    document.getElementById("platformPancake").checked = s.platform?.pancake !== false;
    document.getElementById("platformMessenger").checked = s.platform?.messenger !== false;

    document.getElementById("pancake_messageList").value = s.selectors?.pancake?.messageList || "";
    document.getElementById("pancake_messageItem").value = s.selectors?.pancake?.messageItem || "";
    document.getElementById("pancake_replyBox").value = s.selectors?.pancake?.replyBox || "";
    document.getElementById("pancake_phoneSelector").value = s.selectors?.pancake?.phoneSelector || "";
    document.getElementById("pancake_orderPanelSelector").value = s.selectors?.pancake?.orderPanelSelector || "";
    document.getElementById("pancake_infoPanelSelector").value = s.selectors?.pancake?.infoPanelSelector || "";
    document.getElementById("pancake_customerMsgSelector").value = s.selectors?.pancake?.customerMsgSelector || "";
    document.getElementById("pancake_agentMsgSelector").value = s.selectors?.pancake?.agentMsgSelector || "";

    document.getElementById("messenger_messageList").value = s.selectors?.messenger?.messageList || "";
    document.getElementById("messenger_messageItem").value = s.selectors?.messenger?.messageItem || "";
    document.getElementById("messenger_replyBox").value = s.selectors?.messenger?.replyBox || "";
    document.getElementById("messenger_phoneSelector").value = s.selectors?.messenger?.phoneSelector || "";
    document.getElementById("messenger_customerMsgSelector").value = s.selectors?.messenger?.customerMsgSelector || "";
    document.getElementById("messenger_agentMsgSelector").value = s.selectors?.messenger?.agentMsgSelector || "";
  });
}

function save() {
  const settings = {
    // gasUrl KHONG con doc tu form nua — da co dinh san trong DEFAULT_SETTINGS
    // (pancake-background.js), khong ghi de o day de tranh vo tinh xoa mat URL dang dung.
    useProducts: document.getElementById("useProducts").checked,
    aiProvider: document.getElementById("aiProvider").value,
    aiApiKey: document.getElementById("aiApiKey").value.trim(),
    aiModel: document.getElementById("aiModel").value.trim(),
    enabled: true,
    platform: {
      pancake: document.getElementById("platformPancake").checked,
      messenger: document.getElementById("platformMessenger").checked
    },
    selectors: {
      pancake: {
        messageList: document.getElementById("pancake_messageList").value.trim(),
        messageItem: document.getElementById("pancake_messageItem").value.trim(),
        replyBox: document.getElementById("pancake_replyBox").value.trim(),
        phoneSelector: document.getElementById("pancake_phoneSelector").value.trim(),
        orderPanelSelector: document.getElementById("pancake_orderPanelSelector").value.trim(),
        infoPanelSelector: document.getElementById("pancake_infoPanelSelector").value.trim(),
        customerMsgSelector: document.getElementById("pancake_customerMsgSelector").value.trim(),
        agentMsgSelector: document.getElementById("pancake_agentMsgSelector").value.trim()
      },
      messenger: {
        messageList: document.getElementById("messenger_messageList").value.trim(),
        messageItem: document.getElementById("messenger_messageItem").value.trim(),
        replyBox: document.getElementById("messenger_replyBox").value.trim(),
        phoneSelector: document.getElementById("messenger_phoneSelector").value.trim(),
        customerMsgSelector: document.getElementById("messenger_customerMsgSelector").value.trim(),
        agentMsgSelector: document.getElementById("messenger_agentMsgSelector").value.trim()
      }
    }
  };

  chrome.storage.sync.set(settings, () => {
    const el = document.getElementById("saved");
    el.innerText = "Đã lưu ✓";
    setTimeout(() => (el.innerText = ""), 2000);
  });

  // Don gia vang: ghi rieng qua GAS setSetting (dung chung voi CRM), khong nam trong
  // chrome.storage.sync cua rieng may nay — de doi 1 lan la ap dung ca team.
  const goldEl = document.getElementById("goldUnitAmount");
  const goldStatusEl = document.getElementById("goldUnitStatus");
  const goldAmount = Number(goldEl.value);
  if (goldAmount > 0) {
    goldStatusEl.innerText = "Đang lưu...";
    chrome.runtime.sendMessage({ type: "SET_GOLD_UNIT", payload: { amount: goldAmount } }, (resp) => {
      goldStatusEl.innerText = resp?.ok ? "✓ Đã áp dụng cho cả team" : ("❌ " + (resp?.error || "Lỗi lưu"));
      setTimeout(() => (goldStatusEl.innerText = ""), 3000);
    });
  }
}

// Ghi de toan bo cai dat hien tai bang bo mac dinh dung (GAS URL + selector da xac minh
// qua DevTools) — dung khi extension da cai truoc do va dang giu cau hinh cu/sai, ma
// khong muon go-cai lai tu dau (go-cai moi tu dong ap dung mac dinh qua onInstalled).
function resetToDefault() {
  if (!window.confirm("Đặt lại toàn bộ cài đặt (URL GAS + tất cả selector) về mặc định? Mọi tuỳ chỉnh riêng hiện tại sẽ bị ghi đè.")) return;
  chrome.runtime.sendMessage({ type: "RESET_TO_DEFAULT" }, (res) => {
    if (res?.ok) {
      load();
      const el = document.getElementById("saved");
      el.innerText = "Đã đặt lại về mặc định ✓";
      setTimeout(() => (el.innerText = ""), 2500);
    } else {
      alert("Lỗi đặt lại: " + (res?.error || "không rõ"));
    }
  });
}

// Khoa truy cap CRM (buoc 4a bao mat): luu rieng o storage.local (KHONG sync) — khong dinh toi save()/load() cua cai dat khac.
document.addEventListener("DOMContentLoaded", () => {
  chrome.storage.local.get(["ome_ext_key"], (r) => { document.getElementById("crmExtKey").value = (r && r.ome_ext_key) || ""; });
});
document.getElementById("saveCrmExtKey").addEventListener("click", () => {
  const v = document.getElementById("crmExtKey").value.trim();
  chrome.storage.local.set({ ome_ext_key: v }, () => {
    const el = document.getElementById("crmExtKeySaved");
    el.textContent = "Đã lưu ✔";
    setTimeout(() => { el.textContent = ""; }, 2000);
  });
});


// ── Duyệt mẫu tin (admin): đăng nhập CRM -> token chỉ lưu ở background (pancake-background.js, APPROVER_*) ──
(function apprInit() {
  const $ = (id) => document.getElementById(id);
  const ask = (msg) => new Promise((res) => { try { chrome.runtime.sendMessage(msg, (r) => res(chrome.runtime.lastError ? null : r)); } catch (e) { res(null); } });
  const say = (t, ok) => { const m = $("apprMsg"); m.textContent = t || ""; m.style.color = ok ? "#15803d" : "#b91c1c"; };
  async function refresh() {
    const r = await ask({ type: "APPROVER_STATUS" }), d = r && r.ok ? r.data : null;
    const on = !!(d && d.loggedIn);
    $("apprLoggedIn").style.display = on ? "" : "none"; $("apprLoggedOut").style.display = on ? "none" : "";
    if (on) { $("apprName").textContent = d.name || d.username || ""; $("apprExp").textContent = d.expiresAt ? "(hết hạn " + new Date(d.expiresAt).toLocaleDateString("vi-VN") + ")" : ""; }
  }
  $("apprLogin").addEventListener("click", async () => {
    const btn = $("apprLogin"); btn.disabled = true; say("Đang đăng nhập...", true);
    const r = await ask({ type: "APPROVER_LOGIN", payload: { username: $("apprUser").value, password: $("apprPass").value } });
    btn.disabled = false; $("apprPass").value = "";   // xoá mật khẩu khỏi ô nhập ngay
    if (r && r.ok) { say("Đăng nhập thành công. Mẫu tin chờ duyệt sẽ hiện trên Pancake (tải lại tab Pancake nếu chưa thấy).", true); await refresh(); }
    else say((r && r.error) || "Không kết nối được tới extension. Thử lại.", false);
  });
  $("apprPass").addEventListener("keydown", (e) => { if (e.key === "Enter") $("apprLogin").click(); });
  $("apprLogout").addEventListener("click", async () => { await ask({ type: "APPROVER_LOGOUT" }); say("Đã đăng xuất.", true); await refresh(); });
  refresh();
})();


// ── Key AI cua toi (buoc 2b): dang nhap CRM (moi vai tro) -> token chi o background (AIUSER_*); key luu o SERVER, o day chi hien dang da che ──
(function aiKeyInit() {
  const $ = (id) => document.getElementById(id);
  if (!$("aikLogin")) return;
  const ask = (msg) => new Promise((res) => { try { chrome.runtime.sendMessage(msg, (r) => res(chrome.runtime.lastError ? null : r)); } catch (e) { res(null); } });
  const say = (t, ok) => { const m = $("aikMsg"); m.textContent = t || ""; m.style.color = ok ? "#15803d" : "#b91c1c"; };
  const el = (tag, props, kids) => { const e = document.createElement(tag); Object.assign(e, props || {}); (kids || []).forEach((k) => e.appendChild(k)); return e; };
  function showLoggedOut() { $("aikLoggedIn").style.display = "none"; $("aikLoggedOut").style.display = ""; }
  function row(p) {
    const status = p.personal ? "đang dùng key của bạn " + p.personalMasked : (p.team ? "đang dùng key chung của team" : "chưa có key");
    const keyIn = el("input", { type: "password", placeholder: "Dán key " + p.name, autocomplete: "off" });
    keyIn.style.cssText = "width:100%;box-sizing:border-box;margin:4px 0";
    const stEl = el("div", { textContent: status }); stEl.style.cssText = "font-size:12px;color:#6b7280";
    const title = el("b", { textContent: p.name + (p.free ? " · FREE" : " · trả phí") });
    const head = el("div", {}, [title]);
    if (/^https:\/\//i.test(String(p.keyUrl || ""))) {
      const a = el("a", { href: p.keyUrl, target: "_blank", rel: "noopener noreferrer", textContent: " Lấy key ↗" }); a.style.cssText = "font-size:12px;margin-left:6px";
      head.appendChild(a);
    }
    const mk = (label, grey) => { const b = el("button", { type: "button", textContent: label }); b.style.cssText = "margin-right:6px;" + (grey ? "background:#6b7280" : ""); return b; };
    const bSave = mk("Lưu"), bTest = mk("Thử", true), bDel = mk("Xoá", true);
    if (!p.personal) bDel.style.display = "none";
    const call = async (type, withKey) => {
      const key = keyIn.value.trim();
      if (withKey && !key && type === "AIKEY_SAVE") { say("Dán key vào ô trước khi Lưu.", false); return; }
      [bSave, bTest, bDel].forEach((b) => { b.disabled = true; });
      const r = await ask({ type, payload: { provider: p.id, key: withKey ? key : "" } });
      [bSave, bTest, bDel].forEach((b) => { b.disabled = false; });
      if (!r || !r.ok) { say((r && r.error) || "Không kết nối được tới extension. Thử lại.", false); return; }
      if (r.data && r.data.loggedIn === false) { say("Phiên đăng nhập đã hết hạn — đăng nhập lại.", false); showLoggedOut(); return; }
      if (type === "AIKEY_TEST") { say(r.data.ok ? "✓ " + p.name + ": key dùng được." : "⚠ " + (r.data.error || "Key không dùng được."), !!r.data.ok); return; }
      keyIn.value = "";   // o nhap khong bao gio giu key sau khi gui
      say(type === "AIKEY_SAVE" ? "Đã lưu key " + p.name + "." : "Đã xoá key " + p.name + ".", true);
      await refresh();
    };
    bSave.addEventListener("click", () => call("AIKEY_SAVE", true));
    bTest.addEventListener("click", () => call("AIKEY_TEST", true));   // o trong = thu key da luu (server tu chon key ca nhan)
    bDel.addEventListener("click", () => call("AIKEY_DELETE", false));
    const box = el("div", {}, [head, stEl, keyIn, el("div", {}, [bSave, bTest, bDel])]);
    box.style.cssText = "border:1px solid #e5e7eb;border-radius:8px;padding:8px;margin-bottom:8px";
    return box;
  }
  async function refresh() {
    const st = await ask({ type: "AIUSER_STATUS" }), d = st && st.ok ? st.data : null;
    if (!d || !d.loggedIn) { showLoggedOut(); return; }
    $("aikLoggedOut").style.display = "none"; $("aikLoggedIn").style.display = "";
    $("aikName").textContent = d.name || d.username || ""; $("aikExp").textContent = d.expiresAt ? "(hết hạn " + new Date(d.expiresAt).toLocaleDateString("vi-VN") + ")" : "";
    const list = $("aikList"); list.textContent = "Đang tải danh sách nhà cung cấp...";
    const r = await ask({ type: "AIKEY_LIST" });
    if (!r || !r.ok) { list.textContent = ""; say((r && r.error) || "Không tải được danh sách.", false); return; }
    if (r.data && r.data.loggedIn === false) { showLoggedOut(); say("Phiên đăng nhập đã hết hạn — đăng nhập lại.", false); return; }
    const provs = (r.data.providers || []).slice().sort((a, b) => (b.personal ? 1 : 0) - (a.personal ? 1 : 0) || (b.free ? 1 : 0) - (a.free ? 1 : 0));   // key cua toi truoc, roi nha FREE
    list.textContent = ""; provs.forEach((p) => list.appendChild(row(p)));
  }
  $("aikLogin").addEventListener("click", async () => {
    const btn = $("aikLogin"); btn.disabled = true; say("Đang đăng nhập...", true);
    const r = await ask({ type: "AIUSER_LOGIN", payload: { username: $("aikUser").value, password: $("aikPass").value } });
    btn.disabled = false; $("aikPass").value = "";
    if (r && r.ok) { say("Đăng nhập thành công. Dán key AI miễn phí bên dưới rồi bấm Lưu.", true); await refresh(); }
    else say((r && r.error) || "Không kết nối được tới extension. Thử lại.", false);
  });
  $("aikPass").addEventListener("keydown", (e) => { if (e.key === "Enter") $("aikLogin").click(); });
  $("aikLogout").addEventListener("click", async () => { await ask({ type: "AIUSER_LOGOUT" }); say("Đã đăng xuất.", true); showLoggedOut(); });
  refresh();
})();


// ── Viet tat (go tat trong o chat) — bat/tat luu NGAY (storage.local, khong can bam Luu); cap nhat ngay = hoi lai CRM qua background (GET_VIETTAT) ──
(function () {
  const on = document.getElementById("vtOn"), btn = document.getElementById("vtSync"), st = document.getElementById("vtStatus");
  if (!on || !btn) return;
  const say = (t, bad) => { st.textContent = t; st.style.color = bad ? "#b91c1c" : "#166534"; };
  chrome.storage.local.get({ vtOn: true, vtData: [], vtAt: 0 }, (v) => {
    on.checked = v.vtOn !== false;
    if (v.vtAt) say("Đã có " + (v.vtData || []).length + " mục (cập nhật " + new Date(v.vtAt).toLocaleString("vi-VN") + ")");
  });
  on.addEventListener("change", () => chrome.storage.local.set({ vtOn: on.checked }));
  const kw = document.getElementById("vtKw");   // 💡 Gợi ý khi gõ (mặc định TẮT)
  if (kw) { chrome.storage.local.get({ vtKw: false }, (v) => { kw.checked = v.vtKw === true; }); kw.addEventListener("change", () => chrome.storage.local.set({ vtKw: kw.checked })); }
  // Phím gọi viết tắt (riêng từng máy, lưu ngay): 1-2 ký tự không phải chữ/số/khoảng trắng, không phải "/" (trùng mẫu nhanh gốc Pancake)
  const kin = document.getElementById("vtKey"), kst = document.getElementById("vtKeyStatus"), kdef = document.getElementById("vtKeyDefault");
  if (kin) {
    const ksay = (t, bad) => { kst.textContent = t; kst.style.color = bad ? "#b91c1c" : "#166534"; };
    const valid = (k) => /^[^\p{L}\p{N}\s/]{1,2}$/u.test(k);
    chrome.storage.local.get({ vtKey: "\\" }, (v) => { kin.value = valid(String(v.vtKey || "").trim()) ? String(v.vtKey).trim() : "\\"; });
    const save = () => {
      const k = kin.value.trim();
      if (!k) { ksay("Nhập 1–2 ký tự (hoặc bấm Về mặc định)", true); return; }
      if (k.indexOf("/") >= 0) { ksay("Không dùng \"/\" — trùng mẫu trả lời nhanh gốc của Pancake", true); return; }
      if (!valid(k)) { ksay("Chỉ nhận 1–2 ký tự KHÔNG phải chữ/số/khoảng trắng (vd \\ ; ~ ;;)", true); return; }
      chrome.storage.local.set({ vtKey: k }, () => ksay("✓ Đã lưu: gõ " + k + " + viết tắt"));
    };
    kin.addEventListener("input", save);
    kdef.addEventListener("click", () => { kin.value = "\\"; save(); });
  }
  btn.addEventListener("click", () => {
    btn.disabled = true; say("Đang cập nhật...");
    chrome.runtime.sendMessage({ type: "GET_VIETTAT" }, (r) => {
      btn.disabled = false;
      if (chrome.runtime.lastError || !r || !r.ok) { say("Không cập nhật được: " + ((r && r.error) || (chrome.runtime.lastError && chrome.runtime.lastError.message) || "lỗi mạng"), true); return; }
      chrome.storage.sync.get({ csName: "" }, (sy) => {
        chrome.storage.local.set({ vtData: r.data.snippets, vtAt: Date.now(), vtBy: String(sy.csName || "") }, () => say("✓ Đã cập nhật " + r.data.snippets.length + " mục."));
      });
    });
  });
})();
