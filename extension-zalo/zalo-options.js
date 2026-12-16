document.addEventListener("DOMContentLoaded", () => {
  chrome.storage.local.get(["ome_gas_url", "ome_ext_key"], (res) => {
    document.getElementById("gasUrl").value = res.ome_gas_url || "";
    document.getElementById("extKey").value = res.ome_ext_key || "";
  });
});

document.getElementById("save").addEventListener("click", () => {
  const gasUrl = document.getElementById("gasUrl").value.trim();
  const extKey = document.getElementById("extKey").value.trim();
  chrome.storage.local.set({ ome_gas_url: gasUrl, ome_ext_key: extKey }, () => {
    const saved = document.getElementById("saved");
    saved.textContent = "Đã lưu ✔";
    setTimeout(() => { saved.textContent = ""; }, 2000);
  });
});


// ── Dang nhap ADMIN de mau tin tao tren Zalo AI duoc duyet luon (song song voi Pancake AI: pancake-options.js apprInit + pancake-background.js handleApproverLogin) ──
// Zalo AI khong co background nen dang nhap goi THANG GAS (action webLogin, cung ham voi web CRM). Mat khau KHONG luu; chi luu token phien (+ han) o storage.local
// ('ome_admin_auth', khong dong bo giua may). zalo-content.js (_zaiAdminTokenField_) doc token nay de kem vao saveMessageTemplate/deleteMessageTemplate.
(function apprInit() {
  const $ = (id) => document.getElementById(id);
  if (!$("apprLogin")) return;
  const KEY = "ome_admin_auth";
  const say = (t, ok) => { const m = $("apprMsg"); m.textContent = t || ""; m.style.color = ok ? "#15803d" : "#b91c1c"; };
  const getAuth = () => new Promise((res) => chrome.storage.local.get([KEY], (r) => {
    const a = r && r[KEY];
    if (a && a.expiresAt && Date.now() > a.expiresAt) { chrome.storage.local.remove(KEY); return res(null); }
    res(a && a.token ? a : null);
  }));
  async function refresh() {
    const a = await getAuth(), on = !!a;
    $("apprLoggedIn").style.display = on ? "" : "none"; $("apprLoggedOut").style.display = on ? "none" : "";
    if (on) { $("apprName").textContent = a.name || a.username || ""; $("apprExp").textContent = a.expiresAt ? "(hết hạn " + new Date(a.expiresAt).toLocaleDateString("vi-VN") + ")" : ""; }
  }
  async function login() {
    const username = $("apprUser").value.trim(), password = $("apprPass").value;
    if (!username || !password) throw new Error("Nhập tài khoản và mật khẩu CRM.");
    const l = await new Promise((res) => chrome.storage.local.get(["ome_gas_url"], res));
    const gas = (l && l.ome_gas_url) || ""; if (!gas) throw new Error("Chưa cấu hình URL GAS — nhập ở mục Backend phía trên rồi bấm Lưu cài đặt.");
    const r = await fetch(gas, { method: "POST", body: JSON.stringify({ action: "webLogin", username, password }), headers: { "Content-Type": "text/plain" } });
    const d = await r.json();
    if (!d || !d.ok || !d.token) throw new Error((d && d.error) || "Đăng nhập không thành công.");
    if (String((d.user && d.user.role) || "") !== "admin") throw new Error("Tài khoản này không phải admin nên mẫu tin vẫn phải chờ duyệt.");
    const rec = { token: d.token, username: String((d.user && d.user.username) || username), name: String((d.user && (d.user.name || d.user.username)) || username),
                  role: "admin", expiresAt: Date.now() + Math.max(60000, Number(d.expiresInMs || 6048e5) - 120000) };
    await new Promise((res) => chrome.storage.local.set({ [KEY]: rec }, res));
  }
  $("apprLogin").addEventListener("click", async () => {
    const btn = $("apprLogin"); btn.disabled = true; say("Đang đăng nhập...", true);
    try { await login(); say("Đăng nhập thành công. Từ giờ mẫu bạn tạo trong panel Zalo AI được duyệt luôn.", true); await refresh(); }
    catch (e) { say(String((e && e.message) || e), false); }
    btn.disabled = false; $("apprPass").value = "";   // xoá mật khẩu khỏi ô nhập ngay
  });
  $("apprPass").addEventListener("keydown", (e) => { if (e.key === "Enter") $("apprLogin").click(); });
  $("apprLogout").addEventListener("click", async () => { await new Promise((res) => chrome.storage.local.remove(KEY, res)); say("Đã đăng xuất.", true); await refresh(); });
  refresh();
})();


// ── Key AI cua toi (buoc 2b, song song Pancake AI: pancake-options.js aiKeyInit + pancake-background.js AIUSER_*/AIKEY_*) ──
// Zalo AI khong co background nen goi THANG GAS (webLogin, aiKeyList/Save/Delete/Test). Dang nhap MOI vai tro; mat khau KHONG luu, chi luu token phien o storage.local
// ('ome_user_auth', khong dong bo giua may). zalo-content.js (_zaiAiTokenField_) doc token nay de kem vao action 'ai'/'priceQa'. Key luu o SERVER, o day chi hien dang da che.
(function aiKeyInit() {
  const $ = (id) => document.getElementById(id);
  if (!$("aikLogin")) return;
  const KEY = "ome_user_auth";
  const say = (t, ok) => { const m = $("aikMsg"); m.textContent = t || ""; m.style.color = ok ? "#15803d" : "#b91c1c"; };
  const el = (tag, props, kids) => { const e = document.createElement(tag); Object.assign(e, props || {}); (kids || []).forEach((k) => e.appendChild(k)); return e; };
  const store = { get: () => new Promise((res) => chrome.storage.local.get([KEY, "ome_gas_url"], res)), set: (o) => new Promise((res) => chrome.storage.local.set(o, res)), del: () => new Promise((res) => chrome.storage.local.remove(KEY, res)) };
  async function auth() {
    const r = await store.get(), a = r && r[KEY];
    if (!a || !a.token) return null;
    if (a.expiresAt && Date.now() > a.expiresAt) { await store.del(); return null; }
    return a;
  }
  async function gas(body) {
    const r = await store.get(), url = r && r.ome_gas_url;
    if (!url) throw new Error("Chưa cấu hình URL GAS — nhập ở mục Backend phía trên rồi bấm Lưu cài đặt.");
    const res = await fetch(url, { method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "text/plain" } });
    return res.json();
  }
  function showLoggedOut() { $("aikLoggedIn").style.display = "none"; $("aikLoggedOut").style.display = ""; }
  async function authed(action, p) {   // null = het phien (da xoa) -> UI ve o dang nhap
    const a = await auth(); if (!a) return null;
    const d = await gas({ action, token: a.token, provider: String(p.provider || ""), ...(p.key !== undefined ? { key: String(p.key) } : {}) });
    if (d && d.code === "AUTH") { await store.del(); return null; }
    return d || {};
  }
  function row(p) {
    const status = p.personal ? "đang dùng key của bạn " + p.personalMasked : (p.team ? "đang dùng key chung của team" : "chưa có key");
    const keyIn = el("input", { type: "password", placeholder: "Dán key " + p.name, autocomplete: "off" });
    keyIn.style.cssText = "width:100%;box-sizing:border-box;margin:4px 0;padding:6px 8px;border:1px solid #ccc;border-radius:6px";
    const stEl = el("div", { textContent: status }); stEl.style.cssText = "font-size:12px;color:#6b7280";
    const head = el("div", {}, [el("b", { textContent: p.name + (p.free ? " · FREE" : " · trả phí") })]);
    if (/^https:\/\//i.test(String(p.keyUrl || ""))) {
      const a = el("a", { href: p.keyUrl, target: "_blank", rel: "noopener noreferrer", textContent: " Lấy key ↗" }); a.style.cssText = "font-size:12px;margin-left:6px";
      head.appendChild(a);
    }
    const mk = (label, grey) => { const b = el("button", { type: "button", textContent: label }); b.style.cssText = "margin:4px 6px 0 0;" + (grey ? "background:#6b7280" : ""); return b; };
    const bSave = mk("Lưu"), bTest = mk("Thử", true), bDel = mk("Xoá", true);
    if (!p.personal) bDel.style.display = "none";
    const call = async (action) => {
      const key = keyIn.value.trim();
      if (action === "aiKeySave" && !key) { say("Dán key vào ô trước khi Lưu.", false); return; }
      [bSave, bTest, bDel].forEach((b) => { b.disabled = true; });
      let d;
      try { d = await authed(action, { provider: p.id, key: action === "aiKeyDelete" ? undefined : key }); }
      catch (e) { [bSave, bTest, bDel].forEach((b) => { b.disabled = false; }); say(String((e && e.message) || e), false); return; }
      [bSave, bTest, bDel].forEach((b) => { b.disabled = false; });
      if (d === null) { say("Phiên đăng nhập đã hết hạn — đăng nhập lại.", false); showLoggedOut(); return; }
      if (action === "aiKeyTest") { say(d.ok ? "✓ " + p.name + ": key dùng được." : "⚠ " + (d.error || "Key không dùng được."), !!d.ok); return; }
      if (d.error) { say(String(d.error), false); return; }
      keyIn.value = "";   // o nhap khong bao gio giu key sau khi gui
      say(action === "aiKeySave" ? "Đã lưu key " + p.name + "." : "Đã xoá key " + p.name + ".", true);
      await refresh();
    };
    bSave.addEventListener("click", () => call("aiKeySave"));
    bTest.addEventListener("click", () => call("aiKeyTest"));   // o trong = thu key da luu (server tu chon key ca nhan)
    bDel.addEventListener("click", () => call("aiKeyDelete"));
    const box = el("div", {}, [head, stEl, keyIn, el("div", {}, [bSave, bTest, bDel])]);
    box.style.cssText = "border:1px solid #e5e7eb;border-radius:8px;padding:8px;margin-bottom:8px";
    return box;
  }
  async function refresh() {
    const a = await auth();
    if (!a) { showLoggedOut(); return; }
    $("aikLoggedOut").style.display = "none"; $("aikLoggedIn").style.display = "";
    $("aikName").textContent = a.name || a.username || ""; $("aikExp").textContent = a.expiresAt ? "(hết hạn " + new Date(a.expiresAt).toLocaleDateString("vi-VN") + ")" : "";
    const list = $("aikList"); list.textContent = "Đang tải danh sách nhà cung cấp...";
    let d;
    try { d = await authed("aiKeyList", { provider: "" }); } catch (e) { list.textContent = ""; say(String((e && e.message) || e), false); return; }
    if (d === null) { showLoggedOut(); say("Phiên đăng nhập đã hết hạn — đăng nhập lại.", false); return; }
    if (d.error) { list.textContent = ""; say(String(d.error), false); return; }
    const provs = (d.providers || []).slice().sort((x, y) => (y.personal ? 1 : 0) - (x.personal ? 1 : 0) || (y.free ? 1 : 0) - (x.free ? 1 : 0));   // key cua toi truoc, roi nha FREE
    list.textContent = ""; provs.forEach((p) => list.appendChild(row(p)));
  }
  $("aikLogin").addEventListener("click", async () => {
    const btn = $("aikLogin"); btn.disabled = true; say("Đang đăng nhập...", true);
    try {
      const username = $("aikUser").value.trim(), password = $("aikPass").value;
      if (!username || !password) throw new Error("Nhập tài khoản và mật khẩu CRM.");
      const d = await gas({ action: "webLogin", username, password });
      if (!d || !d.ok || !d.token) throw new Error((d && d.error) || "Đăng nhập không thành công.");
      await store.set({ [KEY]: { token: d.token, username: String((d.user && d.user.username) || username), name: String((d.user && (d.user.name || d.user.username)) || username),
        expiresAt: Date.now() + Math.max(60000, Number(d.expiresInMs || 6048e5) - 120000) } });
      say("Đăng nhập thành công. Dán key AI miễn phí bên dưới rồi bấm Lưu.", true); await refresh();
    } catch (e) { say(String((e && e.message) || e), false); }
    btn.disabled = false; $("aikPass").value = "";   // xoa mat khau khoi o nhap ngay
  });
  $("aikPass").addEventListener("keydown", (e) => { if (e.key === "Enter") $("aikLogin").click(); });
  $("aikLogout").addEventListener("click", async () => { await store.del(); say("Đã đăng xuất.", true); showLoggedOut(); });
  refresh();
})();


// ── Viet tat (go tat trong o chat) — bat/tat luu NGAY (storage.local); cap nhat ngay = goi thang GAS (action vietTat), giong zalo-viettat.js. Dan xuat tu pancake-options.js ──
(function () {
  const on = document.getElementById("vtOn"), btn = document.getElementById("vtSync"), st = document.getElementById("vtStatus");
  if (!on || !btn) return;
  const say = (t, bad) => { st.textContent = t; st.style.color = bad ? "#b91c1c" : "#166534"; };
  chrome.storage.local.get({ vtOn: true, vtData: [], vtAt: 0 }, (v) => {
    on.checked = v.vtOn !== false;
    if (v.vtAt) say("Đã có " + (v.vtData || []).length + " mục (cập nhật " + new Date(v.vtAt).toLocaleString("vi-VN") + ")");
  });
  on.addEventListener("change", () => chrome.storage.local.set({ vtOn: on.checked }));
  const kw = document.getElementById("vtKw");   // 💡 Gợi ý khi gõ (mặc định BẬT)
  if (kw) { chrome.storage.local.get({ vtKw: true }, (v) => { kw.checked = v.vtKw !== false; }); kw.addEventListener("change", () => chrome.storage.local.set({ vtKw: kw.checked })); }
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
    chrome.storage.local.get({ ome_gas_url: "", ome_current_cs: "", ome_ext_key: "" }, async (l) => {
      try {
        const gas = l.ome_gas_url; if (!gas) throw new Error("Chưa cấu hình URL GAS — mở panel Zalo AI trên chat.zalo.me 1 lần.");
        const url = gas + (gas.indexOf("?") >= 0 ? "&" : "?") + "action=vietTat&by=" + encodeURIComponent(l.ome_current_cs || "") + "&src=zalo" + (l.ome_ext_key ? "&ek=" + encodeURIComponent(l.ome_ext_key) : "");
        const d = await (await fetch(url, { redirect: "follow" })).json();
        if (d.error || !Array.isArray(d.snippets)) throw new Error(d.error || "phản hồi không hợp lệ");
        chrome.storage.local.set({ vtData: d.snippets, vtAt: Date.now(), vtBy: String(l.ome_current_cs || "") }, () => say("✓ Đã cập nhật " + d.snippets.length + " mục."));
      } catch (e) { say("Không cập nhật được: " + e.message, true); }
      btn.disabled = false;
    });
  });
})();
