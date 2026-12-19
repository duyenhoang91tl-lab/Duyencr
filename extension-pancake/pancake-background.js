// background.js — Service worker (MV3)
// Gọi thẳng backend Google Apps Script (GAS_URL) của CRM Duyencr — KHÔNG dùng chung
// với link Sasum cũ nữa (2 hệ thống đã tách biệt hoàn toàn). Không có server Flask/RAG
// riêng, mọi request (trừ khi CS cấu hình "AI cá nhân" — xem callAI_ dưới) đi qua 1 Web App
// GAS: POST { action:'ai', prompt, withProducts }.

// Buoc 3b/4a bao mat (2026-10-11): moi request toi GAS/Worker kem src=pancake + khoa extension `ek` (nhap o trang Cai dat, luu
// chrome.storage.local 'ome_ext_key' — KHONG dung storage.sync de khoa khong tu dong bo giua cac may) de GAS ghi log biet nguon goi.
// Chi dong vao URL Google Apps Script / Cloudflare Worker (khong dong vao API Pancake). Hien CHUA chan gi. Khong dung ten `key` vi getSetting&key=... da dung.
(function () {
  const _origFetch = self.fetch.bind(self);
  const GAS_HOST_RE = /^https:\/\/(script\.google\.com|script\.googleusercontent\.com|[^/]*\.workers\.dev)\//;
  const DEFAULT_EXT_KEY = "11223344";   // khoa mac dinh (Duyen 17/12/2026): chua nhap khoa rieng o Cai dat thi dung khoa nay
  let EXT_KEY = DEFAULT_EXT_KEY;
  // Service worker MV3 co the vua khoi dong lai: cho doc khoa xong roi moi goi (chi voi URL GAS), tranh request dau tien mat khoa.
  const keyReady = new Promise((res) => {
    try { chrome.storage.local.get(["ome_ext_key"], (r) => { EXT_KEY = (r && r.ome_ext_key) || DEFAULT_EXT_KEY; res(); }); } catch (e) { res(); }
  });
  try { chrome.storage.onChanged.addListener((c, area) => { if (area === "local" && c.ome_ext_key) EXT_KEY = c.ome_ext_key.newValue || DEFAULT_EXT_KEY; }); } catch (e) {}
  self.fetch = function (u, o) {
    if (typeof u !== "string" || !GAS_HOST_RE.test(u)) return _origFetch(u, o);
    return keyReady.then(() => {
      try {
        if (o && o.method && String(o.method).toUpperCase() === "POST") {
          if (typeof o.body === "string" && o.body.charAt(0) === "{") {
            const rest = o.body.slice(1);
            o = Object.assign({}, o, { body: '{"src":"pancake"' + (EXT_KEY ? ',"ek":' + JSON.stringify(EXT_KEY) : "") + (/^\s*\}/.test(rest) ? "" : ",") + rest });
          }
        } else {
          const add = [];
          if (!/[?&]src=/.test(u)) add.push("src=pancake");
          if (EXT_KEY && !/[?&]ek=/.test(u)) add.push("ek=" + encodeURIComponent(EXT_KEY));
          if (add.length) u += (u.indexOf("?") > -1 ? "&" : "?") + add.join("&");
        }
      } catch (e) {}
      return _origFetch(u, o);
    });
  };
})();

const OLD_SASUM_GAS_URL = "https://script.google.com/macros/s/AKfycbwPQ4HwD8R1HQFtU0xQslqGgr4HSlgzQlWFZs-8mtVY1CK9kBvwJWsIOzVuj6WM1mg-/exec";

const DEFAULT_SETTINGS = {
  gasUrl: "https://script.google.com/macros/s/AKfycbx3QT6YIzQ7SQEwQPkljVeEdmTSBQQSxtTp2hTFYOeCKB_K4BHcUTSLi54LlmB9q_E6sQ/exec",
  enabled: true,
  csName: "", // CS đang dùng máy này — ghi vào cột 'cs' khi lưu, giống ô CS sticky bên Zalo AI
  useProducts: false, // tương ứng checkbox "Tra cứu sản phẩm" bên Zalo AI
  platform: {
    pancake: true,
    messenger: true
  },
  selectors: {
    pancake: {
      // Xac minh qua DevTools (F12) tren giao dien Pancake thuc te + nguoi dung xac nhan
      // truc tiep (2026-09-26): Pancake da doi cau truc DOM tin nhan — .body-conver-item
      // (dung truoc 2026-09-13) KHONG CON nua. Cau truc moi (xac nhan bang anh chup DevTools
      // cho ca 2 chieu tin, khach va page):
      //   div.media-body
      //     div.media-body-text.media-message-from-customer(-.has-avatar) | .media-message-from-page
      //       div.message-text-field
      //         div.message-text-ele.client-message   <- tin cua KHACH (giu nguyen ten class)
      //         div.message-text-ele.page-message      <- tin cua PAGE/shop (giu nguyen ten class)
      // #message-col-list (vung chua toan bo list) KHONG doi, van dung. messageItem tro thang
      // vao .message-text-ele (khong phai .media-body ben ngoai) vi day la cap doi la noi mang
      // class client-message/page-message truc tiep tren chinh no — de el.matches() trong
      // detectSender_ nhan dung (neu messageItem la .media-body thi client-message/page-message
      // nam o phan tu con chau, el.matches() se luon fail va sender luon ra "unknown").
      messageList: "#message-col-list",
      messageItem: ".message-text-ele",
      replyBox: "#replyBoxComposer",
      phoneSelector: "",
      orderPanelSelector: "",
      // SĐT hiển thị trong khung "Thông tin" bên phải khi mở 1 đơn/hội thoại (class ổn định
      // "info-order" — KHÔNG dùng id kiểu "#copy-xxxx..." vì Pancake sinh ngẫu nhiên id đó
      // riêng cho từng khách, đổi khác mỗi lần mở khách khác).
      infoPanelSelector: ".info-order",
      customerMsgSelector: ".message-text-ele.client-message",
      agentMsgSelector: ".message-text-ele.page-message"
    },
    messenger: {
      // Messenger dùng role/aria-label khá ổn định hơn Pancake (ít đổi class ngẫu nhiên) —
      // để sẵn giá trị khởi điểm hợp lý, vẫn có thể ghi đè trong Options nếu Facebook đổi UI.
      messageList: "[role='main']",
      messageItem: "[role='row']",
      replyBox: "div[contenteditable='true'][role='textbox']",
      phoneSelector: "",
      customerMsgSelector: "",
      agentMsgSelector: ""
    }
  }
};

chrome.runtime.onInstalled.addListener(async () => {
  const existing = await chrome.storage.sync.get(null);
  if (!existing || Object.keys(existing).length === 0) {
    await chrome.storage.sync.set(DEFAULT_SETTINGS);
  } else if (existing.gasUrl === OLD_SASUM_GAS_URL) {
    // Migrate: may nao lo con luu link Sasum cu -> tu dong chuyen sang link Duyencr moi.
    await chrome.storage.sync.set({ gasUrl: DEFAULT_SETTINGS.gasUrl });
  }
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type === "OPEN_OPTIONS") {
    // Content script khong duoc phep goi truc tiep chrome.runtime.openOptionsPage() — chi
    // background/extension pages moi co quyen nay, nen panel nho background mo ho.
    chrome.runtime.openOptionsPage();
    return false;
  }
  if (msg?.type === "GET_SETTINGS") {
    chrome.storage.sync.get(null, (settings) => {
      sendResponse({ ok: true, settings: { ...DEFAULT_SETTINGS, ...settings } });
    });
    return true;
  }

  // Dung cho nut "Đặt lại về mặc định" trong Options — ghi de toan bo settings hien tai
  // bang DEFAULT_SETTINGS (GAS URL + selector da xac minh), khong can go/cai lai extension.
  if (msg?.type === "RESET_TO_DEFAULT") {
    chrome.storage.sync.set(DEFAULT_SETTINGS, () => {
      sendResponse({ ok: true, settings: DEFAULT_SETTINGS });
    });
    return true;
  }

  // Dung rieng cho trang Options — CS dan Provider/Key/Model (CHUA luu) vao form, bam nut
  // "🔍 Kiem tra Key" o do la toi thang day, goi 1 request that toi nha cung cap (KHONG qua
  // GAS, khong luu gi ca) voi 1 prompt ngan de bao ngay key co chay duoc khong, kem NGUYEN
  // VAN loi that tu nha cung cap neu sai (het quota/sai quyen/model bi doi ten...) — tu phuc
  // vu, khong phai doi den luc tra loi khach that moi biet key hong.
  if (msg?.type === "TEST_AI_KEY") {
    handleTestAiKey(msg.payload)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  if (msg?.type === "FETCH_SUGGESTION") {
    handleFetchSuggestion(msg.payload)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  // Nhan vien hoi AI ve gia -> tra loi van ngan (xem handleAskPrice)
  if (msg?.type === "ASK_PRICE") {
    handleAskPrice(msg.payload)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  // Mèo AI 🛍️: thông tin sản phẩm từ sheet (GAS spInfo / spInfoImage — không cần đăng nhập, xem handleSpInfo)
  if (msg?.type === "SP_INFO" || msg?.type === "SP_INFO_IMAGE") {
    handleSpInfo(msg.type, msg.payload || {})
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  // Mèo AI 💰: bảng giá phẳng y như ô chọn sản phẩm khi Tạo đơn trên CRM (xem handleGetPriceCatalog)
  if (msg?.type === "PRICE_CATALOG") {
    handleGetPriceCatalog()
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  // Mèo AI: hỏi tồn kho (xem handleAskStock)
  if (msg?.type === "ASK_STOCK") {
    handleAskStock(msg.payload)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  // Soan 1 trong 3 "cau mo dau" chu dong (goc nhin khac nhau) — giong het OPENER_ANGLES ben
  // Zalo AI. Dung khi CS muon chu dong nhan truoc cho khach (khong phai tra loi tin khach gui).
  if (msg?.type === "FETCH_OPENER") {
    handleFetchOpener(msg.payload)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  if (msg?.type === "LOOKUP_CUSTOMER") {
    handleLookupCustomer(msg.payload)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  // Lich su don POS cua 1 SDT (GAS action 'donOrdersByPhone' — CUNG nguon voi tab "Lich su don" tren CRM index.html,
  // _loadPosOrdersForPhone_). Chi goi khi CS bam nut "Lich su don" (khong tai san cho moi khach de khong lam cham tra cuu).
  if (msg?.type === "POS_ORDERS") {
    handlePosOrders(msg.payload)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  if (msg?.type === "SAVE_CARE") {
    // Xoa cache tra cuu truoc VA sau khi luu: sau khi CS luu, lan tra cuu ke tiep phai thay du lieu moi
    _lookupCache.clear();
    handleSaveCare(msg.payload)
      .then((data) => { _lookupCache.clear(); sendResponse({ ok: true, data }); })
      .catch((err) => { _lookupCache.clear(); sendResponse({ ok: false, error: String(err?.message || err) }); });
    return true;
  }

  // Xac thuc tai khoan khi CS doi ten sang nguoi khac — mat khau chi gui toi GAS (action
  // 'verifyLogin', kiem tra phia server), KHONG luu o bat ky dau trong extension.
  // CS sua cau tra loi AI roi bam "Luu de AI hoc" — ghi vao sheet AIContext (type combo_template),
  // dung CHUNG action saveAIContext + cung loai voi nut "Luu mau" ben Zalo AI.
  if (msg?.type === "SAVE_AI_EXAMPLE") {
    handleSaveAiExample(msg.payload)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  if (msg?.type === "VERIFY_LOGIN") {
    handleVerifyLogin(msg.payload)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  if (msg?.type === "GET_CS_NAMES") {
    handleGetCsNames()
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  // Danh sach Nick Zalo dung chung ca team — dung chung setting 'nickZaloList' voi Zalo AI
  // (action:'getSetting'/key:'nickZaloList'), de 2 extension hien cung 1 danh sach nick.
  if (msg?.type === "GET_NICK_LIST") {
    handleGetNickList()
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  // Them 1 nick moi vao danh sach dung chung (action:'addZaloNick' — GAS tu merge, khong ghi
  // de mat nick cu; neu GAS cu chua co action nay thi fallback doc-merge-ghi qua setSetting,
  // giong het logic ben Zalo AI).
  if (msg?.type === "ADD_NICK") {
    handleAddNick(msg.payload)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  // 2 co Admin dieu khien truong "SDT Zalo" (khoa han / cho Sale tu them) — dung chung setting
  // voi appweb (zaloPhoneFieldLocked, zaloPhoneSaleCanAdd), doc 1 lan khi mo panel.
  if (msg?.type === "GET_ZALOPHONE_SETTINGS") {
    handleGetZaloPhoneSettings()
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  // Danh sach khach can nhac hen HOM NAY (doc tu cot 'Hẹn' trong CareData) — action:'reminders',
  // dung chung endpoint voi portal (index.html). Chi doc, khong ghi -> khong dung do voi Zalo AI/portal.
  if (msg?.type === "GET_REMINDERS") {
    handleGetReminders(msg.payload)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  // So lieu ca nhan cua CS (tong don, doanh thu, ty le chot, hoa hong, thuong) — action:'csStats' (GET, chi doc).
  if (msg?.type === "GET_CS_STATS") {
    handleGetCsStats(msg.payload)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  // Danh sach SDT duoc chia cho 1 CS (cac dot "Chia data" tren CRM) — action:'assign' (GET, chi
  // doc), loc san theo ?csName= o phia server de nhe. Dung cho muc "📋 Data được chia" trong panel.
  if (msg?.type === "GET_ASSIGNED_DATA") {
    handleGetAssignedData(msg.payload)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  // Tich/bo tich "Da goi xong" cho 1 SDT trong muc "Data được chia" — action:'toggleAssignDone'
  // (POST, ghi). Server tu tim dung (cac) dot chia cua CS nay co chua SDT nay de cap nhat.
  if (msg?.type === "TOGGLE_ASSIGN_DONE") {
    handleToggleAssignDone(msg.payload)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  // Soan tin follow-up chu dong cho 1 khach trong danh sach nhac hen (khac voi FETCH_SUGGESTION
  // la tra loi tin khach nhan toi) — dung chung action:'ai' nhung prompt khac.
  if (msg?.type === "FETCH_FOLLOWUP_SUGGESTION") {
    handleFetchFollowUpSuggestion(msg.payload)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  // Tra cuu bang gia — action:'priceSearch', dung chung file PRICE_SS_ID (Sheet DANH_MUC).
  if (msg?.type === "GET_PRICE") {
    handleGetPrice(msg.payload)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  // Tra cuu CTKM (khuyen mai/giam gia) — action:'ctkmSearch', cung file PRICE_SS_ID (Sheet
  // CTKM), TRUC TIEP theo tu khoa, KHONG qua AI (giong het co che GET_PRICE o tren). Doi ten
  // rieng GET_CTKM_SEARCH (khong dung chung GET_CTKM) de khong dam voi kenh GET_CTKM da co san
  // (load nguyen van CTKM cho "Soan don", khong loc tu khoa) — 2 tinh nang khac muc dich.
  if (msg?.type === "GET_CTKM_SEARCH") {
    handleGetCtkmSearch(msg.payload)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  // NHAC QUY TRINH CHAT (GAS v13.60-coach): hoi GAS chatCoach?conv=<page_id>_<psid> (khoa ek tu gan o lop fetch chung) -> viec sale con thieu theo kich ban
  // (gui anh + ghi am, bao gia kem CTKM, size tay, xac nhan don...). Content script hien the "Nhac quy trinh" trong panel (docs/NHAC-QUY-TRINH-CHAT.md).
  if (msg?.type === "GET_CHAT_COACH") {
    handleGetChatCoach(msg.payload)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  // Danh sach PHANG cho "Tim anh san pham" — action:'productImageFlat', cung co che voi
  // GET_PRICE_FLAT (cascading Nhom SP -> Ten SP -> Kieu/Size -> Chat lieu), kem link anh moi
  // dong de FE goi tiep GET_DRIVE_IMAGE khi CS da thu hep dung ve 1 dong.
  if (msg?.type === "GET_PRODUCT_IMAGE_FLAT") {
    handleGetProductImageFlat()
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }
  // Doc 1 anh THEO DUNG link CS da chon (sau khi thu hep dan) — action:'driveImageFromLink'.
  if (msg?.type === "GET_DRIVE_IMAGE") {
    handleGetDriveImage(msg.payload)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  // Thu vien san pham (noi dung tu van + anh) cho muc "Tim anh san pham".
  if (msg?.type === "GET_PLIB_PRODUCT" || msg?.type === "GET_PLIB_IMAGE") {
    handlePlib(msg.type, msg.payload)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  // Cay Nhom SP → Ten SP → Kieu/Size cho "Soan don" (bo loc dropdown nhieu tang thay vi go tim)
  // Danh muc PHANG (action priceCatalogFlat) cho "Soan don": go ten -> loc -> dropdown thu hep dan
  if (msg?.type === "GET_PRICE_FLAT") {
    handleGetPriceFlat()
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  if (msg?.type === "GET_PRICE_TREE") {
    handleGetPriceTree()
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  // CTKM (sheet CTKM, cung file gia, nam ben canh sheet DANH_MUC) cho "Soan don": doc toan
  // bo cac chuong trinh khuyen mai dang co de CS xem/doi chieu khi len don.
  if (msg?.type === "GET_CTKM") {
    handleGetCtkm()
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  // COMBO CO SAN (sheet COMBO, GAS comboList) cho "Soan don": doc combo DANG AP DUNG de them ca bo vao gio.
  if (msg?.type === "GET_COMBOS") {
    handleGetCombos()
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  // U3d: cấu hình khuyến mãi do admin cài trên CRM (Settings 'promoConfig'), dùng cho nút "Áp CT tự động" ở giỏ hàng.
  if (msg?.type === "GET_PROMO_CONFIG") {
    handleGetPromoConfig()
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  // Cay "Tinh trang CS" dong (co optgroup) — dung chung voi Zalo AI/appweb, de dropdown
  // Trang thai CS ben Pancake AI hien dung nhom giong het cac noi khac.
  if (msg?.type === "GET_CARE_STATUS_TREE") {
    handleGetCareStatusTree()
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  // Truong tu tao (admin them ben app web chinh) — dung chung setting 'customFields' voi
  // khStatusTree/nickZaloList, KHONG can them action rieng o backend GAS.
  if (msg?.type === "GET_CUSTOM_FIELDS") {
    handleGetCustomFields()
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  // Don gia 1 don vi "vang" trong gio hang Soan don — dung chung setting 'goldUnitAmount' voi
  // CRM (2 noi admin co the cai: gear Cai dat tren CRM, hoac Options cua extension nay).
  if (msg?.type === "GET_GOLD_UNIT") {
    handleGetGoldUnit()
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  // Admin luu don gia vang tu trang Options — ghi chung setting GAS 'goldUnitAmount' voi CRM.
  if (msg?.type === "SET_GOLD_UNIT") {
    handleSetGoldUnit(msg.payload)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  // Bang tra menh + mau canned response phong thuy (chi dung tren Messenger/Thu Hien) —
  // action:'getKnowledge', doc/tu tao sheet Menh + CannedResponses rieng, KHONG dung cot CareData.
  if (msg?.type === "GET_KNOWLEDGE") {
    handleGetKnowledge()
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  // Thu vien "Mau tin nhan tu van khach" (them 2026-10, theo yeu cau Duyen "crm + pancake ai")
  // — action:'messageTemplates', dung CHUNG 1 nguon voi form them/sua tren CRM (tab Zalo AI),
  // doc moi lan mo tab de luon thay ban moi nhat tu noi khac them vao.
  // Them/sua/xoa mau tin NGAY TREN Pancake — dung CHUNG action saveMessageTemplate/deleteMessageTemplate
  // voi form tren CRM (tab Zalo AI) nen 2 noi tu dong bo ve cung sheet MessageTemplates.
  // Sua/them/xoa "Mau co san (phong thuy)" (sheet CannedResponses) — xoa cache pkKnowledge de lan sau tai lai ban moi.
  if (msg?.type === "SAVE_CANNED" || msg?.type === "DELETE_CANNED") {
    const body = msg.type === "SAVE_CANNED"
      ? { action: "saveCannedResponse", canned: { id: msg.payload?.id || "", nhom: msg.payload?.nhom || "", label: msg.payload?.label || "", text: msg.payload?.text || "" } }
      : { action: "deleteCannedResponse", id: msg.payload?.id || "" };
    _postGas_(body)
      .then((data) => { chrome.storage.local.remove(["pkKnowledge", "pkKnowledgeTs"]); sendResponse({ ok: true, data }); })
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  // Mã bốc thăm (B5a, 2026-12-15): sale nhập SĐT + ngày + số mã trên Pancake → GAS luckyCreate (khoá extension `ek` + src tự gắn ở lớp fetch chung; userName/saleName = tên CS đang dùng).
  // KHÔNG dùng _postGas_ vì nó NÉM LỖI khi data.error — ở đây cần giữ nguyên {ok:false, code:'DUP', existing:[…]} để panel hiện mã đã có. KHÔNG bao giờ gửi force (chỉ admin ở CRM web).
  if (msg?.type === "LUCKY_CREATE") {
    handleLuckyCreate(msg.payload)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  // Tra mã bốc thăm (B5c): GAS luckyByPhone (khoá extension `ek` tự gắn ở lớp fetch chung). Handler riêng, giữ nguyên `code` (AUTH/PHONE) cho panel.
  if (msg?.type === "LUCKY_BY_PHONE") {
    handleLuckyByPhone(msg.payload)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  if (msg?.type === "SAVE_MESSAGE_TEMPLATE") {
    handleSaveMessageTemplate(msg.payload)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }
  // Mau tin kem tep: lay byte 1 tep dinh kem (server chi tra tep co trong cot extra cua mau) de dan vao o chat
  if (msg?.type === "GET_TEMPLATE_FILE") {
    handleGetTemplateFile(msg.id)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }
  if (msg?.type === "UPLOAD_TEMPLATE_FILE") {
    handleUploadTemplateFile(msg.payload)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }
  if (msg?.type === "DELETE_MESSAGE_TEMPLATE") {
    handleDeleteMessageTemplate(msg.payload)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  // Nut "Quet tu cam": gui doan chat dang soan len GAS (action scanBanned, dung chung danh sach tu cam voi giam sat chat) -> { hits:[{word,thayThe}] }
  if (msg?.type === "SCAN_BANNED") {
    _postGas_({ action: "scanBanned", text: String(msg.payload?.text || "") })
      .then((data) => sendResponse({ ok: true, data: { hits: data.hits || [] } }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  // Viet tat (go tat -> chen noi dung): doc danh sach tu sheet VietTat cua CRM (muc chung + muc rieng cua CS dang dung may nay).
  if (msg?.type === "GET_VIETTAT") {
    handleGetVietTat()
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  // Viet tat — SUA mau tra loi nhanh tu bang \ (nut ✏️). Muc RIENG -> luu ngay; muc CHUNG / mau tin CRM -> de xuat cho admin duyet (admin da dang nhap -> luu ngay). Dinh TU CAM -> server tu choi (loi tieng Viet tra ve nguyen van).
  if (msg?.type === "VIETTAT_SAVE") {
    handleSaveVietTat(msg.payload)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  if (msg?.type === "VIETTAT_UPLOAD") {
    handleUploadVietTat(msg.payload)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  // Viet tat — "Dung lai ban chung": xoa BAN RIENG (ghi de muc chung) cua chinh minh.
  if (msg?.type === "VIETTAT_DELETE") {
    handleDeleteVietTat(msg.payload)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  // Viet tat kem ANH: lay byte 1 anh Drive co san (server chi tra anh thuoc muc viet tat nguoi nay duoc thay).
  if (msg?.type === "GET_VIETTAT_IMAGE") {
    handleGetVietTatImage(msg.id)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  // Combo kem ANH: lay byte 1 anh combo (server chi tra anh thuoc combo DANG AP DUNG).
  if (msg?.type === "GET_COMBO_IMAGE") {
    handleGetComboImage(msg.id)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  if (msg?.type === "GET_MESSAGE_TEMPLATES") {
    handleGetMessageTemplates()
      .then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  // ── KEY AI CA NHAN: dang nhap (moi vai tro) + danh sach/luu/xoa/thu key — token chi o background ──
  if (msg?.type === "AIUSER_LOGIN" || msg?.type === "AIUSER_LOGOUT" || msg?.type === "AIUSER_STATUS" || /^AIKEY_(LIST|SAVE|DELETE|TEST)$/.test(msg?.type || "")) {
    const run = msg.type === "AIUSER_LOGIN" ? handleAiUserLogin(msg.payload)
      : msg.type === "AIUSER_LOGOUT" ? handleAiUserLogout()
      : msg.type === "AIUSER_STATUS" ? handleAiUserStatus()
      : handleAiKeyCall({ AIKEY_LIST: "aiKeyList", AIKEY_SAVE: "aiKeySave", AIKEY_DELETE: "aiKeyDelete", AIKEY_TEST: "aiKeyTest" }[msg.type], msg.payload);
    run.then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  // ── DUYET MAU TIN NGAY TREN PANCAKE (chi admin; token dang nhap CHI nam o background, khong gui ra trang Pancake) ──
  if (msg?.type === "APPROVER_LOGIN" || msg?.type === "APPROVER_LOGOUT" || msg?.type === "APPROVER_STATUS" || msg?.type === "TPL_PENDING" || msg?.type === "TPL_DECIDE" || msg?.type === "VT_PENDING" || msg?.type === "VT_DECIDE") {
    const run = msg.type === "APPROVER_LOGIN" ? handleApproverLogin(msg.payload)
      : msg.type === "APPROVER_LOGOUT" ? handleApproverLogout()
      : msg.type === "APPROVER_STATUS" ? handleApproverStatus()
      : msg.type === "TPL_PENDING" ? handleTplPending()
      : msg.type === "VT_PENDING" ? handleVtPending()
      : msg.type === "VT_DECIDE" ? handleVtDecide(msg.payload)
      : handleTplDecide(msg.payload);
    run.then((data) => sendResponse({ ok: true, data }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

});

// Tra cứu khách theo SĐT — GET GAS_URL?action=lookup&phone=... y hệt doLookup() bên Zalo AI.

// ── DUYET MAU TIN: dang nhap admin + danh sach cho duyet + duyet/tu choi ──
// NGUYEN NHAN GOC them: mau tin nhan vien de xuat chi duyet duoc tren CRM, admin dang lam viec o Pancake khong biet co mau moi.
// Mat khau KHONG luu: dang nhap = POST webLogin (cung ham voi web CRM) -> luu token phien (het han theo server, ~7 ngay) o storage.local (khong dong bo giua may).
const APPROVER_KEY = "pkApprover";
async function _apprGet_() {
  const o = await chrome.storage.local.get(APPROVER_KEY), a = o[APPROVER_KEY];
  if (!a || !a.token) return null;
  if (a.expiresAt && Date.now() > a.expiresAt) { await chrome.storage.local.remove(APPROVER_KEY); return null; }
  return a;
}
async function handleApproverLogin(p) {
  const username = String(p?.username || "").trim(), password = String(p?.password || "");
  if (!username || !password) throw new Error("Nh\u1eadp t\u00e0i kho\u1ea3n v\u00e0 m\u1eadt kh\u1ea9u CRM.");
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) throw new Error("Ch\u01b0a c\u1ea5u h\u00ecnh URL Web App GAS.");
  const res = await fetch(cfg.gasUrl, { method: "POST", body: JSON.stringify({ action: "webLogin", username, password }), headers: { "Content-Type": "text/plain" } });
  const data = await res.json();
  if (!data || !data.ok || !data.token) throw new Error((data && data.error) || "\u0110\u0103ng nh\u1eadp kh\u00f4ng th\u00e0nh c\u00f4ng.");
  const role = String(data.user?.role || "");
  if (role !== "admin") throw new Error("T\u00e0i kho\u1ea3n n\u00e0y kh\u00f4ng ph\u1ea3i admin n\u00ean kh\u00f4ng c\u00f3 quy\u1ec1n duy\u1ec7t m\u1eabu tin.");
  const rec = { token: data.token, username: String(data.user?.username || username), name: String(data.user?.name || data.user?.username || username),
                role, expiresAt: Date.now() + Math.max(60000, Number(data.expiresInMs || 6048e5) - 120000) };
  await chrome.storage.local.set({ [APPROVER_KEY]: rec });
  return { name: rec.name, expiresAt: rec.expiresAt };
}
async function handleApproverLogout() { await chrome.storage.local.remove(APPROVER_KEY); return { loggedIn: false }; }
async function handleApproverStatus() {
  const a = await _apprGet_();
  return a ? { loggedIn: true, name: a.name, username: a.username, expiresAt: a.expiresAt } : { loggedIn: false };
}
// ── KEY AI CA NHAN (Duyen 12/2026, buoc 2b): dang nhap CRM bang BAT KY vai tro (khong chi admin) -> token phien o storage.local (key pkUser), ──
// token CHI nam o background. Moi request 'ai'/'priceQa' kem token nay (hoac token admin da dang nhap o muc Duyet mau) de backend uu tien KEY AI RIENG cua nguoi do;
// khong dang nhap -> khong kem token -> backend dung key chung nhu cu. Key duoc luu o SERVER (apiUser_<user>_<nha>), extension chi gui/nhan dang da che.
const AIUSER_KEY = "pkUser";
async function _aiUserGet_() {
  const o = await chrome.storage.local.get(AIUSER_KEY), a = o[AIUSER_KEY];
  if (!a || !a.token) return null;
  if (a.expiresAt && Date.now() > a.expiresAt) { await chrome.storage.local.remove(AIUSER_KEY); return null; }
  return a;
}
async function _aiTokenField_() {
  try {
    const u = await _aiUserGet_(); if (u) return { token: u.token };
    const a = await _apprGet_(); return a && a.token ? { token: a.token } : {};
  } catch (_) { return {}; }
}
async function handleAiUserLogin(p) {
  const username = String(p?.username || "").trim(), password = String(p?.password || "");
  if (!username || !password) throw new Error("Nhập tài khoản và mật khẩu CRM.");
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) throw new Error("Chưa cấu hình URL Web App GAS.");
  const res = await fetch(cfg.gasUrl, { method: "POST", body: JSON.stringify({ action: "webLogin", username, password }), headers: { "Content-Type": "text/plain" } });
  const data = await res.json();
  if (!data || !data.ok || !data.token) throw new Error((data && data.error) || "Đăng nhập không thành công.");
  const rec = { token: data.token, username: String(data.user?.username || username), name: String(data.user?.name || data.user?.username || username),
                expiresAt: Date.now() + Math.max(60000, Number(data.expiresInMs || 6048e5) - 120000) };
  await chrome.storage.local.set({ [AIUSER_KEY]: rec });
  return { name: rec.name, expiresAt: rec.expiresAt };
}
async function handleAiUserLogout() { await chrome.storage.local.remove(AIUSER_KEY); return { loggedIn: false }; }
async function handleAiUserStatus() {
  const a = await _aiUserGet_();
  return a ? { loggedIn: true, name: a.name, username: a.username, expiresAt: a.expiresAt } : { loggedIn: false };
}
// aiKeyList / aiKeySave / aiKeyDelete / aiKeyTest (GAS, deu can token). Het han/sai token (code AUTH) -> xoa phien de UI hien lai o dang nhap.
async function handleAiKeyCall(action, p) {
  const a = await _aiUserGet_();
  if (!a) return { loggedIn: false };
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) throw new Error("Chưa cấu hình URL Web App GAS.");
  const body = { action, token: a.token, provider: String(p?.provider || "") };
  if (action === "aiKeySave" || action === "aiKeyTest") body.key = String(p?.key || "");
  let data;
  try {
    const res = await fetch(cfg.gasUrl, { method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "text/plain" } });
    data = await res.json();
  } catch (e) { throw new Error("Không gọi được GAS: " + e.message); }
  if (data && data.code === "AUTH") { await chrome.storage.local.remove(AIUSER_KEY); return { loggedIn: false }; }
  if (!data) throw new Error("GAS không trả lời.");
  if (data.error && action !== "aiKeyTest") throw new Error(String(data.error));
  return { loggedIn: true, ...data };
}

async function handleTplPending() {
  const a = await _apprGet_();
  if (!a) return { loggedIn: false };
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) throw new Error("Ch\u01b0a c\u1ea5u h\u00ecnh URL Web App GAS.");
  const sep = cfg.gasUrl.includes("?") ? "&" : "?";
  const res = await fetch(cfg.gasUrl + sep + "action=tplPending&token=" + encodeURIComponent(a.token), { redirect: "follow" });
  const data = await res.json();
  if (data && data.code === "FORBIDDEN") { await chrome.storage.local.remove(APPROVER_KEY); return { loggedIn: false, expired: true }; }   // phien het han / mat quyen admin
  if (data.error) throw new Error(data.error);
  return { loggedIn: true, name: a.name, count: Number(data.count) || 0, items: Array.isArray(data.items) ? data.items : [] };
}
// Duyet DE XUAT VIET TAT (sua chu / doi thu muc cua muc chung, muc moi) ngay tren Pancake — cung admin da dang nhap, cung token (chi nam o background).
async function handleVtPending() {
  const a = await _apprGet_();
  if (!a) return { loggedIn: false };
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) throw new Error("Chưa cấu hình URL Web App GAS.");
  const sep = cfg.gasUrl.includes("?") ? "&" : "?";
  const res = await fetch(cfg.gasUrl + sep + "action=vietTatProposals&token=" + encodeURIComponent(a.token), { redirect: "follow" });
  const data = await res.json();
  if (data && data.code === "FORBIDDEN") { await chrome.storage.local.remove(APPROVER_KEY); return { loggedIn: false, expired: true }; }
  if (data.error) throw new Error(data.error);
  const items = (Array.isArray(data.items) ? data.items : []).filter((x) => x && x.status === "pending");
  return { loggedIn: true, name: a.name, count: items.length, items };
}
async function handleVtDecide(p) {
  const a = await _apprGet_();
  if (!a) throw new Error("Phiên đăng nhập duyệt đã hết. Vào Cài đặt extension đăng nhập lại.");
  const decision = p?.decision === "reject" ? "reject" : p?.decision === "approve" ? "approve" : "";
  if (!decision || !p?.id) throw new Error("Thiếu mã đề xuất hoặc quyết định.");
  try {
    return await _postGas_({ action: "vietTatDecide", id: String(p.id), decision, note: String(p.reason || "").slice(0, 300), token: a.token });
  } catch (e) {
    if (/FORBIDDEN|Chỉ admin/i.test(String(e?.message || e))) { await chrome.storage.local.remove(APPROVER_KEY); throw new Error("Phiên đăng nhập hết hạn hoặc không còn quyền admin. Đăng nhập lại trong Cài đặt extension."); }
    throw e;
  }
}
async function handleTplDecide(p) {
  const a = await _apprGet_();
  if (!a) throw new Error("Phi\u00ean \u0111\u0103ng nh\u1eadp duy\u1ec7t m\u1eabu \u0111\u00e3 h\u1ebft. V\u00e0o C\u00e0i \u0111\u1eb7t extension \u0111\u0103ng nh\u1eadp l\u1ea1i.");
  const decision = p?.decision === "reject" ? "reject" : p?.decision === "approve" ? "approve" : "";
  if (!decision || !p?.id) throw new Error("Thi\u1ebfu m\u00e3 m\u1eabu ho\u1eb7c quy\u1ebft \u0111\u1ecbnh.");
  try {
    return await _postGas_({ action: "approveMessageTemplate", id: String(p.id), decision, reason: String(p.reason || "").slice(0, 300), token: a.token });
  } catch (e) {
    if (/FORBIDDEN|Chi admin/i.test(String(e?.message || e))) { await chrome.storage.local.remove(APPROVER_KEY); throw new Error("Phi\u00ean \u0111\u0103ng nh\u1eadp h\u1ebft h\u1ea1n ho\u1eb7c kh\u00f4ng c\u00f2n quy\u1ec1n admin. \u0110\u0103ng nh\u1eadp l\u1ea1i trong C\u00e0i \u0111\u1eb7t extension."); }
    throw e;
  }
}

// Trả về { care: {...}|null, orders: [...] }.
async function handleLookupCustomer(payload) {
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };

  if (!cfg.gasUrl) {
    throw new Error("Chưa cấu hình URL Web App GAS.");
  }
  const phone = payload?.phone;
  if (!phone) {
    throw new Error("Không có số điện thoại để tra cứu.");
  }

  // TOI UU TOC DO (06/10/2026): content script goi LOOKUP_CUSTOMER tu 4 cho (tu dong do SDT, mo the khach,
  // soan don...) nen cung 1 SDT bi tra cuu lap lai lien tuc, moi lan 1 request GAS cham. Cache ngan
  // han trong service worker (20s) + gop request dang bay cung SDT thanh 1. SAVE_CARE xoa cache.
  // payload.fresh = true de bo qua cache khi can du lieu moi nhat.
  const key = cfg.gasUrl + "|" + phone;
  if (!payload?.fresh) {
    const hit = _lookupCache.get(key);
    if (hit && Date.now() - hit.t < LOOKUP_TTL_MS) return hit.data;
    const flying = _lookupInflight.get(key);
    if (flying) return flying;
  }

  const sep = cfg.gasUrl.includes("?") ? "&" : "?";
  const url = cfg.gasUrl + sep + "action=lookup&phone=" + encodeURIComponent(phone);

  const p = (async () => {
    const res = await fetch(url, { redirect: "follow" });
    const data = await res.json();
    if (data.error) throw new Error(data.error);

    const orders = (data.orders || []).slice().sort((a, b) => parseDateSafe(b.date) - parseDateSafe(a.date));
    const out = { care: data.care || null, orders, cskh: data.cskh || [], don: data.don || [] }; // cskh = dòng của SĐT này ở nguồn "CSKH-Duyên" (GAS lookup)
    _lookupCache.set(key, { t: Date.now(), data: out });
    if (_lookupCache.size > 200) _lookupCache.delete(_lookupCache.keys().next().value);
    return out;
  })();
  _lookupInflight.set(key, p);
  try { return await p; } finally { _lookupInflight.delete(key); }
}
const _posOrdersCache = new Map(); // "gasUrl|phone" -> { t, orders }
const POS_ORDERS_TTL_MS = 60000;
async function handlePosOrders(payload) {
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) throw new Error("Chưa cấu hình URL Web App GAS.");
  const phone = payload?.phone;
  if (!phone) throw new Error("Không có số điện thoại.");
  const key = cfg.gasUrl + "|" + phone;
  const hit = _posOrdersCache.get(key);
  if (hit && Date.now() - hit.t < POS_ORDERS_TTL_MS) return { orders: hit.orders, baseOrders: hit.baseOrders || [] };
  const sep = cfg.gasUrl.includes("?") ? "&" : "?";
  const res = await fetch(cfg.gasUrl + sep + "action=donOrdersByPhone&phone=" + encodeURIComponent(phone), { redirect: "follow" });
  const data = await res.json();
  if (!data || data.ok === false || data.error) throw new Error((data && data.error) || "GAS không trả lịch sử đơn Pos.");
  const orders = Array.isArray(data.orders) ? data.orders : [];
  const baseOrders = Array.isArray(data.baseOrders) ? data.baseOrders : [];   // đơn Base gần đây (GAS donOrdersByPhone.baseOrders) — hiện cạnh đơn Pos; server cũ không có → []
  _posOrdersCache.set(key, { t: Date.now(), orders, baseOrders });
  if (_posOrdersCache.size > 100) _posOrdersCache.delete(_posOrdersCache.keys().next().value);
  return { orders, baseOrders };
}
const _lookupCache = new Map();    // "gasUrl|phone" -> { t, data }
const _lookupInflight = new Map(); // "gasUrl|phone" -> Promise (gop request trung)
const LOOKUP_TTL_MS = 20000;

// Ghi 1 dong care (status/zalo/cs/note/lich hen...) — action:'saveSingle', CUNG action va
// CUNG shape 'row' voi doSaveStatus() ben Zalo AI (content.js), de ghi dung 19 cot CareData.
// QUAN TRONG: content.js phia truoc PHAI tu dien day du cac truong khong sua (schedules,
// schedGoi..., nickZalos...) lay tu care hien tai — GAS se ghi DE TRONG cac cot nao thieu
// trong payload (xem careRow_ trong gas_v13.js), khong tu merge nhu 4 truong mo rong.
async function handleSaveCare(row) {
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) throw new Error("Chưa cấu hình URL Web App GAS.");
  if (!row?.phone) throw new Error("Thiếu số điện thoại.");

  const isNewCustomer = !!row.isNewCustomer;
  const cleanRow = Object.assign({}, row);
  delete cleanRow.isNewCustomer; // co chi de bao hieu noi bo, khong phai 1 cot CareData that

  const res = await fetch(cfg.gasUrl, {
    method: "POST",
    body: JSON.stringify({ action: "saveSingle", row: cleanRow }),
    headers: { "Content-Type": "text/plain" }
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error);

  // Khách MỚI (nguồn "Chăm sóc") — ghi thêm vào sheet riêng "KH Chăm sóc mới" để tính vào
  // Báo cáo D, KHÔNG gộp báo cáo doanh số A/B/C (giống hệt luồng tương ứng bên Zalo AI).
  // Không để lỗi bước này chặn kết quả lưu chính.
  if (isNewCustomer && cleanRow.name) {
    try {
      await fetch(cfg.gasUrl, {
        method: "POST",
        body: JSON.stringify({ action: "addCareLead", phone: cleanRow.phone, name: cleanRow.name, note: cleanRow.note || '', cs: cleanRow.cs || '' }),
        headers: { "Content-Type": "text/plain" }
      });
    } catch (eLead) { /* khong chan ket qua luu chinh neu buoc nay loi */ }
  }

  return data;
}

async function handleSaveAiExample(payload) {
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) throw new Error("Chưa cấu hình URL Web App GAS.");
  const content = String(payload?.content || "").trim();
  if (!content) throw new Error("Câu trả lời trống.");
  const ctx = ("Khách: " + String(payload?.question || "").slice(0, 200) + (payload?.cs ? " | CS: " + payload.cs : "")).slice(0, 300);
  const res = await fetch(cfg.gasUrl, {
    method: "POST",
    body: JSON.stringify({ action: "saveAIContext", type: "combo_template", content, context: ctx }),
    headers: { "Content-Type": "text/plain" }
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return data;
}

async function handleVerifyLogin(payload) {
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) throw new Error("Chưa cấu hình URL Web App GAS.");
  const res = await fetch(cfg.gasUrl, {
    method: "POST",
    body: JSON.stringify({ action: "verifyLogin", username: payload?.username || "", password: payload?.password || "" }),
    headers: { "Content-Type": "text/plain" }
  });
  const data = await res.json();
  if (data.error && data.ok === undefined) throw new Error(data.error);
  return data; // { ok, username, role, name } | { ok:false, error }
}

// Lay danh sach ten CS — action:'users', dung chung voi Zalo AI (loadCSNames_ trong content.js)
async function handleGetCsNames() {
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) return [];

  const sep = cfg.gasUrl.includes("?") ? "&" : "?";
  const res = await fetch(cfg.gasUrl + sep + "action=users", { redirect: "follow" });
  const data = await res.json();
  if (!data.users) return [];
  return data.users
    .filter((u) => u.active !== false)
    .map((u) => u.username || u.name)
    .filter(Boolean);
}

// Lay danh sach Nick Zalo dung chung ca team — action:'getSetting'&key='nickZaloList',
// dung chung setting voi Zalo AI (nickZaloList luu duoi dang JSON string).
async function handleGetNickList() {
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) return [];

  const sep = cfg.gasUrl.includes("?") ? "&" : "?";
  const res = await fetch(cfg.gasUrl + sep + "action=getSetting&key=nickZaloList", { redirect: "follow" });
  const data = await res.json();
  let list = [];
  if (data.value) { try { list = JSON.parse(data.value); } catch (e) {} }
  return Array.isArray(list) ? list : [];
}

// Cay "Tinh trang CS" dong tu GAS (dong bo voi appweb) — uu tien action:'getSetting'&key=
// 'careStatus'; neu setting rieng chua co thi fallback doc tu action:'customers' (field
// careStatus tra ve kem trong response) — CUNG LOGIC voi loadCareStatusTree_() ben Zalo AI.
async function handleGetCareStatusTree() {
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) return [];

  const sep = cfg.gasUrl.includes("?") ? "&" : "?";
  let tree = null;
  try {
    const res = await fetch(cfg.gasUrl + sep + "action=getSetting&key=careStatus", { redirect: "follow" });
    const data = await res.json();
    if (data && data.value) {
      try { tree = typeof data.value === "string" ? JSON.parse(data.value) : data.value; } catch (e) {}
    }
  } catch (e) { /* thu fallback ben duoi */ }

  if (!Array.isArray(tree) || !tree.length) {
    try {
      const res = await fetch(cfg.gasUrl + sep + "action=customers", { redirect: "follow" });
      const data = await res.json();
      if (data && Array.isArray(data.careStatus) && data.careStatus.length) tree = data.careStatus;
    } catch (e) { /* het cach, tra ve mang rong -> content.js tu fallback ve CARE_STATUSES tinh */ }
  }
  return Array.isArray(tree) ? tree : [];
}

// Danh sach "truong tu tao" (admin them ben app web chinh) — action:'getSetting'&key=
// 'customFields', CUNG co che voi khStatusTree/nickZaloList. Tra ve [] neu chua co gi.
async function handleGetCustomFields() {
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) return [];

  const sep = cfg.gasUrl.includes("?") ? "&" : "?";
  try {
    const res = await fetch(cfg.gasUrl + sep + "action=getSetting&key=customFields", { redirect: "follow" });
    const data = await res.json();
    if (data && data.value) {
      const arr = typeof data.value === "string" ? JSON.parse(data.value) : data.value;
      if (Array.isArray(arr)) return arr;
    }
  } catch (e) { /* het cach, tra ve mang rong */ }
  return [];
}

// Don gia 1 don vi "vang" (d) trong gio hang "Soan don" — setting dung chung 'goldUnitAmount'
// voi CRM (admin cai o gear "Cai dat" trong Bao cao doanh so, HOAC ngay trong Options cua
// Pancake AI — ca 2 cung ghi/doc 1 key GAS nen chi can cai 1 cho la ap dung toan team).
async function handleGetGoldUnit() {
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) return 350000;

  const sep = cfg.gasUrl.includes("?") ? "&" : "?";
  try {
    const res = await fetch(cfg.gasUrl + sep + "action=getSetting&key=goldUnitAmount", { redirect: "follow" });
    const data = await res.json();
    const n = Number(data?.value);
    if (n > 0) return n;
  } catch (e) { /* het cach, dung mac dinh */ }
  return 350000;
}

// Admin cai don gia vang truc tiep tu Options cua Pancake AI — ghi vao setting chung GAS
// 'goldUnitAmount' (setSetting), CUNG 1 key ma CRM doc/ghi, nen ap dung cho ca team ngay.
async function handleSetGoldUnit(payload) {
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) throw new Error("Chưa cấu hình URL Web App GAS.");
  const n = Number(payload?.amount);
  if (!(n > 0)) throw new Error("Đơn giá vàng không hợp lệ.");
  await fetch(cfg.gasUrl, {
    method: "POST",
    body: JSON.stringify({ action: "setSetting", key: "goldUnitAmount", value: String(n) }),
    headers: { "Content-Type": "text/plain" }
  });
  return { amount: n };
}

// 2 co Admin dieu khien truong "SDT Zalo" (xem CARE_HEADERS trong gas_v13.js) — doc gop 1 lan
// 2 action:'getSetting' (zaloPhoneFieldLocked, zaloPhoneSaleCanAdd). Mac dinh: khong khoa,
// Sale duoc them (dung yeu cau ban dau) neu GAS chua tung luu setting nay.
async function handleGetZaloPhoneSettings() {
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) return { locked: false, saleCanAdd: true };
  const sep = cfg.gasUrl.includes("?") ? "&" : "?";
  let locked = false, saleCanAdd = true;
  try {
    const r1 = await fetch(cfg.gasUrl + sep + "action=getSetting&key=zaloPhoneFieldLocked", { redirect: "follow" });
    const d1 = await r1.json();
    locked = d1 && d1.value === "true";
  } catch (e) { /* giu mac dinh */ }
  try {
    const r2 = await fetch(cfg.gasUrl + sep + "action=getSetting&key=zaloPhoneSaleCanAdd", { redirect: "follow" });
    const d2 = await r2.json();
    saleCanAdd = !(d2 && d2.value === "false");
  } catch (e) { /* giu mac dinh */ }
  return { locked, saleCanAdd };
}

// Them 1 nick moi vao danh sach dung chung — uu tien action:'addZaloNick' (GAS tu merge vao
// danh sach chung, khong ghi de mat nick da co); neu ban GAS cu chua co action nay (loi tra
// ve) thi fallback: doc list moi nhat, tu merge, roi ghi lai qua setSetting — GIONG HET logic
// ben Zalo AI content.js (nzAddBtn handler) de 2 ben khong bao gio ghi de mat du lieu cua nhau.
async function handleAddNick(payload) {
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) throw new Error("Chưa cấu hình URL Web App GAS.");
  const nick = (payload?.nick || "").trim();
  if (!nick) throw new Error("Tên nick trống.");

  try {
    const res = await fetch(cfg.gasUrl, {
      method: "POST",
      body: JSON.stringify({ action: "addZaloNick", nick }),
      headers: { "Content-Type": "text/plain" }
    });
    const data = await res.json();
    if (data && !data.error) return { list: await handleGetNickList() };
  } catch (e) { /* fallback bên dưới */ }

  const list = await handleGetNickList();
  if (!list.includes(nick)) list.push(nick);
  await fetch(cfg.gasUrl, {
    method: "POST",
    body: JSON.stringify({ action: "setSetting", key: "nickZaloList", value: JSON.stringify(list) }),
    headers: { "Content-Type": "text/plain" }
  });
  return { list };
}

function parseDateSafe(d) {
  // DT TONG tra ngay dang "dd/MM/yyyy [HH:mm]" — Date.parse hieu nham thanh MM/dd (vd 05/10 -> 10 thang 5), nen xu ly dang VN truoc.
  const m = String(d || "").match(/^\s*(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ T](\d{1,2}):(\d{2}))?/);
  if (m) return new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0)).getTime();
  const t = Date.parse(d);
  return isNaN(t) ? 0 : t;
}

// ─── Goi truc tiep 1 provider dang OpenAI-compatible (Groq/Cerebras/OpenRouter/OpenAI deu
// cung dinh dang request/response chat completions) bang key CA NHAN cua CS — cung dinh dang
// voi _aiOpenAICompat_ trong gas_v13.js de nhat quan, nhung goi THANG tu may CS, khong qua GAS.
async function _callOpenAICompatDirect_(baseUrl, apiKey, model, defaultModel, prompt, label) {
  const m = (model || "").trim() || defaultModel;
  let res, txt;
  try {
    res = await fetch(baseUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + apiKey },
      body: JSON.stringify({
        model: m,
        messages: [{ role: "user", content: prompt }],
        temperature: 0.7,
        max_tokens: 400
      })
    });
    txt = await res.text();
  } catch (e) {
    throw new Error(`Không gọi được ${label} (mạng/CORS): ` + e.message);
  }
  if (!res.ok) {
    let msg = txt;
    try { const j = JSON.parse(txt); msg = (j.error && (j.error.message || j.error)) || txt; } catch (e) {}
    throw new Error(`${label} lỗi ${res.status}: ${String(msg).substring(0, 300)}`);
  }
  let d;
  try { d = JSON.parse(txt); } catch (e) { throw new Error(`${label} trả về dữ liệu không đọc được: ` + txt.substring(0, 200)); }
  const t = d.choices && d.choices[0] && d.choices[0].message && d.choices[0].message.content;
  if (!t) throw new Error(`${label} không trả về nội dung.`);
  return { text: t, provider: `${label} (key riêng)` };
}

// Dang ky tat ca provider ho tro cho "AI ca nhan" — moi provider mo rong sau nay CHI can them
// 1 dong o day, khong phai sua callAI_/handleTestAiKey (dispatcher doc du lieu tu day).
const AI_DIRECT_PROVIDERS = {
  gemini:     { label: "Gemini",     kind: "gemini",        defaultModel: "gemini-flash-latest" },
  groq:       { label: "Groq",       kind: "openai-compat", baseUrl: "https://api.groq.com/openai/v1/chat/completions",  defaultModel: "openai/gpt-oss-120b" },
  cerebras:   { label: "Cerebras",   kind: "openai-compat", baseUrl: "https://api.cerebras.ai/v1/chat/completions",      defaultModel: "gpt-oss-120b" },
  openrouter: { label: "OpenRouter", kind: "openai-compat", baseUrl: "https://openrouter.ai/api/v1/chat/completions",    defaultModel: "google/gemma-2-9b-it:free" },
  openai:     { label: "OpenAI",     kind: "openai-compat", baseUrl: "https://api.openai.com/v1/chat/completions",      defaultModel: "gpt-5.4-mini" }
};

async function _callAiDirect_(provider, apiKey, model, prompt) {
  const pv = AI_DIRECT_PROVIDERS[provider];
  if (!pv) throw new Error("Provider không hợp lệ: " + provider);
  if (pv.kind === "gemini") return await _callGeminiDirect_(apiKey, model, prompt);
  return await _callOpenAICompatDirect_(pv.baseUrl, apiKey, model, pv.defaultModel, prompt, pv.label);
}

// ─── Goi truc tiep Gemini (dinh dang rieng cua Google) bang key CA NHAN cua CS — cung
// dinh dang request/response voi _aiGemini_ trong gas_v13.js de nhat quan, nhung goi THANG
// tu may CS toi Google (khong qua GAS, khong dung key chung cua team). model mac dinh dung
// alias 'gemini-flash-latest' (luon tro toi ban Flash moi nhat con duoc ho tro) — KHONG dung
// 'gemini-2.0-flash' nhu truoc day vi model do Google da chinh thuc khai tu/shutdown.
async function _callGeminiDirect_(apiKey, model, prompt) {
  const m = (model || "").trim() || "gemini-flash-latest";
  const url = "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(m) + ":generateContent?key=" + encodeURIComponent(apiKey);
  let res, txt;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.7, maxOutputTokens: 400 }
      })
    });
    txt = await res.text();
  } catch (e) {
    throw new Error("Không gọi được Gemini (mạng/CORS): " + e.message);
  }
  if (!res.ok) {
    let msg = txt;
    try { const j = JSON.parse(txt); msg = (j.error && j.error.message) || txt; } catch (e) {}
    // Loi hay gap: 400 API key khong hop le (sai/thieu quyen), 404 sai ten model (vd model da
    // bi Google khai tu), 429 het quota mien phi trong ngay.
    throw new Error(`Gemini lỗi ${res.status}: ${String(msg).substring(0, 300)}`);
  }
  let d;
  try { d = JSON.parse(txt); } catch (e) { throw new Error("Gemini trả về dữ liệu không đọc được: " + txt.substring(0, 200)); }
  const t = d.candidates && d.candidates[0] && d.candidates[0].content && d.candidates[0].content.parts && d.candidates[0].content.parts[0] && d.candidates[0].content.parts[0].text;
  if (!t) {
    // Vd bi chan boi safety filter -> candidates[0].finishReason = 'SAFETY', khong co text.
    const reason = d.candidates && d.candidates[0] && d.candidates[0].finishReason;
    throw new Error("Gemini không trả về nội dung" + (reason ? ` (finishReason: ${reason})` : "") + ".");
  }
  return { text: t, provider: "Gemini (key riêng)" };
}

// ─── Dispatcher dung chung cho MOI noi can sinh van ban AI (tra loi tin khach / 3 cau mo
// dau / follow-up nhac hen): neu CS da cau hinh "AI ca nhan" (Options → dien Provider +
// API Key, bat ky provider nao trong AI_DIRECT_PROVIDERS) thi goi THANG toi nha cung cap do tu
// chinh may CS, khong di qua GAS/key chung cua team. Neu chua cau hinh thi roi ve duong cu, goi
// GAS dung AI chung, KHONG bao loi.
//
// Luu y quan trong: goi truc tiep kieu nay se KHONG co tinh nang "Tra cuu san pham" (tu dinh
// kem anh tu Google Drive) vi tinh nang do can GAS truy cap Drive cua team — AI rieng chi
// tra ve van ban.
async function callAI_(cfg, prompt, withProducts) {
  if (cfg.aiProvider && AI_DIRECT_PROVIDERS[cfg.aiProvider] && cfg.aiApiKey) {
    return await _callAiDirect_(cfg.aiProvider, cfg.aiApiKey, cfg.aiModel, prompt);
  }
  const data = await callAiWithRetry_(cfg.gasUrl, prompt, withProducts);
  // bannedHits/rewritten: cờ TỪ CẤM do GAS trả (callAI_ quét lại câu AI) — chuyển tiếp để content.js cảnh báo CS; AI riêng (gọi thẳng nhà cung cấp) không qua GAS nên không có cờ.
  return { text: data.text, provider: data.provider, image: data.image || null, imageSkipped: data.imageSkipped || null, bannedHits: Array.isArray(data.bannedHits) && data.bannedHits.length ? data.bannedHits : null, rewritten: !!data.rewritten };
}

// Dung cho nut "🔍 Kiem tra Key" trong trang Options — CHI goi truc tiep provider CS vua chon
// (khong bao gio roi ve GAS/AI chung, khac voi callAI_ o tren), vi muc dich la kiem tra DUNG cai
// key CS vua dan co tu no chay duoc khong, khong phai lay 1 cau tra loi bang moi gia. Khong luu
// gi vao storage — payload la du lieu form CHUA luu, chi dung 1 lan roi bo.
async function handleTestAiKey(payload) {
  const provider = payload?.provider;
  const apiKey = (payload?.apiKey || "").trim();
  const model = (payload?.model || "").trim();
  if (!provider || !apiKey) throw new Error("Thiếu Provider hoặc API Key.");
  const testPrompt = 'Trả lời đúng 2 chữ "Đã kết nối" để xác nhận API key hoạt động, không thêm gì khác.';
  const data = await _callAiDirect_(provider, apiKey, model, testPrompt);
  return { reply: (data.text || "").trim().slice(0, 60) };
}

// Goi GAS action:'ai' (co retry khi Groq bao 429/rate-limit) — dung chung cho ca tra loi tin
// khach lan "3 cau mo dau" lan follow-up, tranh lap code retry 3 lan rieng le.
async function callAiWithRetry_(gasUrl, prompt, withProducts) {
  for (let attempt = 0; attempt <= 2; attempt++) {
    let res, data;
    try {
      res = await fetch(gasUrl, {
        method: "POST",
        body: JSON.stringify({ action: "ai", prompt, withProducts: !!withProducts, ...(await _aiTokenField_()) }),
        headers: { "Content-Type": "text/plain" }
      });
      data = await res.json();
    } catch (e) {
      throw new Error("Không gọi được GAS: " + e.message);
    }
    if (data && data.ok) return data;
    const err = String((data && data.error) || "Lỗi GAS không rõ nguyên nhân");
    if (err.indexOf("429") !== -1 && attempt < 2) {
      const m = err.match(/try again in ([0-9.]+)s/i);
      const waitMs = m ? Math.ceil(parseFloat(m[1]) * 1000) + 1500 : 16000;
      await new Promise((r) => setTimeout(r, waitMs));
      continue;
    }
    throw new Error(err);
  }
  throw new Error("Quá số lần thử lại (rate limit).");
}

// Gọi GAS action:'ai' — CÙNG payload shape với content.js của Zalo AI (_aiCall_),
// tự retry khi gặp lỗi 429 (Groq rate limit) giống hệt logic bên Zalo AI.
async function handleFetchSuggestion(payload) {
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };

  if (!cfg.gasUrl) {
    throw new Error("Chưa cấu hình URL Web App GAS. Mở Options của extension và dán URL (giống ô cấu hình bên Zalo AI).");
  }

  const prompt = buildPrompt(payload);
  const withProducts = payload?.withProducts !== undefined ? payload.withProducts : !!cfg.useProducts;
  const data = await callAI_(cfg, prompt, withProducts);
  // GAS trả về { ok:true, text:"...", provider:"...", image?: {name, base64, mimeType},
  // imageSkipped?: {name, reason} } — image chỉ có khi bật "Tra cứu sản phẩm" và tên 1 file
  // ảnh trong thư mục kiến thức Drive khớp từ khoá; imageSkipped báo trường hợp khớp tên
  // nhưng file >3MB nên GAS không đọc được — content.js hiện nút "Copy ảnh" hoặc cảnh báo tương ứng.
  // (Khi dùng AI riêng qua callAI_, image/imageSkipped luôn null — xem ghi chú trên callAI_.)
  return {
    suggestion: (data.text || "").trim(),
    provider: data.provider,
    image: data.image || null,
    imageSkipped: data.imageSkipped || null,
    bannedHits: Array.isArray(data.bannedHits) && data.bannedHits.length ? data.bannedHits : null, rewritten: !!data.rewritten
  };
}

// Ghép tin nhắn khách + ngữ cảnh + hồ sơ khách (custLines) + giọng văn thành 1 prompt —
// cùng cấu trúc với doGenerate()/buildCustLines() bên Zalo AI content.js, để 2 bên tư vấn
// nhất quán dựa trên cùng 1 kiểu prompt.
function buildPrompt(payload) {
  const platformLabel = payload.platform === "messenger" ? "Messenger" : "Pancake";
  const msgs = payload.messages || [];
  const tone = payload.tone || "Thân thiện";
  const custLines = payload.custLines || [];
  const context = (payload.context || "").trim();

  // Nếu content.js đã phân biệt được khách/nhân viên (đã cấu hình customerMsgSelector/
  // agentMsgSelector trong Options), gắn nhãn từng dòng để AI hiểu đúng ai nói gì —
  // không thì giữ nguyên định dạng cũ (chỉ nối text, không nhãn) để không đổi hành vi
  // với cấu hình cũ chưa có 2 selector này.
  const known = msgs.some((m) => m.from === "customer" || m.from === "agent");
  const msgText = known
    ? msgs
        .filter((m) => m.text)
        .map((m) => `${m.from === "agent" ? "CS" : m.from === "customer" ? "Khách" : "?"}: ${m.text}`)
        .join("\n")
    : msgs.map((m) => m.text).filter(Boolean).join("\n---\n");

  const lines = custLines.slice();
  if (context) lines.push(`Ngữ cảnh: ${context}`);
  if (payload.stonePref) lines.push(`Loại đá khách hỏi: ${payload.stonePref}`);
  const custBlock = lines.length ? `[KH] ${lines.join(" | ")}\n` : "";

  // Khong co tin nhan nao (CS chi go san pham vao o "Ngu canh / San pham"): soan tin tu van ve
  // chinh san pham do — dua ten san pham len [Yeu cau] de GAS loc tu khoa tra cuu dung chu.
  if (!msgText.trim() && context) {
    return (
      custBlock +
      `[Kênh] ${platformLabel}\n` +
      `[Yêu cầu] Tư vấn sản phẩm: ${context}\n` +
      `[Giọng văn] ${tone}\n` +
      `Soạn 1 tin nhắn tư vấn về sản phẩm trên (dùng thông tin trong dữ liệu sản phẩm nếu có), ngắn gọn, tiếng Việt tự nhiên.`
    );
  }

  return (
    custBlock +
    `[Kênh] ${platformLabel}\n` +
    `[TN khách] ${msgText}\n` +
    `[Giọng văn] ${tone}\n` +
    `Soạn 1 tin nhắn trả lời phù hợp, ngắn gọn, tiếng Việt tự nhiên.`
  );
}

// Soạn 1 trong 3 "câu mở đầu" chủ động (góc nhìn khác nhau) — payload: {custLines, tone,
// angleInstr}. KHÔNG có [TN khách] vì đây là chủ động nhắn trước, không phải trả lời.
async function handleFetchOpener(payload) {
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) throw new Error("Chưa cấu hình URL Web App GAS.");

  const custLines = payload?.custLines || [];
  const tone = payload?.tone || "Thân thiện";
  const angleInstr = payload?.angleInstr || "";
  const custLinesFull = payload?.stonePref ? [...custLines, `Loại đá khách hỏi: ${payload.stonePref}`] : custLines;
  const custBlock = custLinesFull.length ? `[KH] ${custLinesFull.join(" | ")}\n` : "";
  const prompt =
    custBlock +
    `[Giọng văn] ${tone}\n` +
    `Soạn 1 tin nhắn CHỦ ĐỘNG bắt chuyện với khách, theo hướng: ${angleInstr} ` +
    `Ngắn gọn, tự nhiên, tiếng Việt, không giống mẫu quảng cáo.`;

  const withProducts = payload?.withProducts !== undefined ? payload.withProducts : !!cfg.useProducts;
  const data = await callAI_(cfg, prompt, withProducts);
  return { suggestion: (data.text || "").trim(), provider: data.provider, bannedHits: Array.isArray(data.bannedHits) && data.bannedHits.length ? data.bannedHits : null, rewritten: !!data.rewritten };
}

// Danh sach nhac hen hom nay cho 1 CS — action:'reminders' (GET, chi doc, khong ghi gi).
// Backend tu loc theo ngay hom nay + gop trung SDT, xem action==='reminders' trong gas_v13.js.
async function handleGetReminders(payload) {
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) throw new Error("Chưa cấu hình URL Web App GAS.");

  const cs = payload?.cs || cfg.csName || "";
  const sep = cfg.gasUrl.includes("?") ? "&" : "?";
  const url = cfg.gasUrl + sep + "action=reminders" + (cs ? "&cs=" + encodeURIComponent(cs) : "");
  const res = await fetch(url, { redirect: "follow" });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return { reminders: data.reminders || [] };
}

// So lieu ca nhan cua 1 CS trong khoang ngay — action:'csStats' (GET). Tra ve { ok, totalOrders, revenue, closeRate,
// commission{...}, bonus{...} } — tinh o GAS (buildCsStats_) cung quy tac voi Bao cao E cua CRM.
async function handleGetCsStats(payload) {
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) throw new Error("Chưa cấu hình URL Web App GAS.");
  const cs = payload?.cs || cfg.csName || "";
  if (!cs) throw new Error("Chưa chọn CS.");
  const sep = cfg.gasUrl.includes("?") ? "&" : "?";
  const url = cfg.gasUrl + sep + "action=csStats&cs=" + encodeURIComponent(cs) +
    "&dateFrom=" + encodeURIComponent(payload?.dateFrom || "") + "&dateTo=" + encodeURIComponent(payload?.dateTo || "");
  const res = await fetch(url, { redirect: "follow" });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  if (data.ok === false) throw new Error("Không tính được số liệu.");
  return data;
}

// Danh sach SDT duoc chia cho 1 CS (cac dot "Chia data" tren CRM) — action:'assign' (GET, chi doc).
// Loc san theo csName o phia server (xem gas_v13.js) de nhe, khong phai tai toan bo assignHistory.
async function handleGetAssignedData(payload) {
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) throw new Error("Chưa cấu hình URL Web App GAS.");
  const cs = payload?.cs || cfg.csName || "";
  if (!cs) throw new Error("Chưa chọn CS.");
  const sep = cfg.gasUrl.includes("?") ? "&" : "?";
  const url = cfg.gasUrl + sep + "action=assign&csName=" + encodeURIComponent(cs);
  const res = await fetch(url, { redirect: "follow" });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return { assignHistory: data.assignHistory || [] };
}

// Tich/bo tich "Da goi xong" cho 1 SDT trong muc "Data duoc chia" — action:'toggleAssignDone' (POST, ghi).
// Server tu tim dung (cac) dot chia cua CS nay co chua SDT nay de cap nhat (xem toggleAssignDone_ trong gas_v13.js).
async function handleToggleAssignDone(payload) {
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) throw new Error("Chưa cấu hình URL Web App GAS.");
  const cs = payload?.cs || cfg.csName || "";
  const phone = payload?.phone || "";
  if (!cs || !phone) throw new Error("Thiếu CS hoặc số điện thoại.");
  const res = await fetch(cfg.gasUrl, {
    method: "POST",
    body: JSON.stringify({ action: "toggleAssignDone", csName: cs, phone, done: !!payload?.done }),
    headers: { "Content-Type": "text/plain" }
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return { changed: data.changed || 0 };
}

// Soan tin follow-up chu dong cho 1 khach (khac voi tra loi tin khach nhan toi) — cung action:'ai'.
async function handleFetchFollowUpSuggestion(payload) {
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) throw new Error("Chưa cấu hình URL Web App GAS.");

  const prompt =
    `SĐT: ${payload?.phone || ""}\n` +
    (payload?.status ? `Tình trạng CS: ${payload.status}\n` : "") +
    (payload?.note ? `Ghi chú lịch hẹn: ${payload.note}\n` : "") +
    `Soạn 1 tin nhắn hỏi thăm/follow-up chủ động, ngắn gọn, thân thiện, tiếng Việt tự nhiên để chủ động nhắn cho khách này hôm nay.`;

  const data = await callAI_(cfg, prompt, !!cfg.useProducts);
  return { suggestion: (data.text || "").trim(), provider: data.provider, bannedHits: Array.isArray(data.bannedHits) && data.bannedHits.length ? data.bannedHits : null, rewritten: !!data.rewritten };
}

// Tra cuu bang gia theo tu khoa — action:'priceSearch' (GET, chi doc). Backend tu tim
// khong dau tren tat ca cot cua sheet DANH_MUC, tra ve toi da 50 dong khop.
async function handleGetPrice(payload) {
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) throw new Error("Chưa cấu hình URL Web App GAS.");

  const q = payload?.q || "";
  const sep = cfg.gasUrl.includes("?") ? "&" : "?";
  const url = cfg.gasUrl + sep + "action=priceSearch" + (q ? "&q=" + encodeURIComponent(q) : "");
  const res = await fetch(url, { redirect: "follow" });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return { rows: data.rows || [], total: data.total || 0 };
}

// Thong tin san pham tu SHEET cho Mèo AI 🛍️ — GAS action:'spInfo' (danh sach) / 'spInfoImage' (byte 1 anh: row, k, w). Chi doc, khong can token.
async function handleSpInfo(type, payload) {
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) throw new Error("Chưa cấu hình URL Web App GAS.");
  const sep = cfg.gasUrl.includes("?") ? "&" : "?";
  const qs = type === "SP_INFO_IMAGE"
    ? "action=spInfoImage&row=" + encodeURIComponent(payload.row || "") + "&k=" + encodeURIComponent(payload.k || 0) + "&w=" + encodeURIComponent(payload.w || 400)
    : "action=spInfo";
  let data;
  try { data = await (await fetch(cfg.gasUrl + sep + qs, { redirect: "follow" })).json(); }
  catch (e) { throw new Error("Không gọi được GAS: " + e.message); }
  if (type === "SP_INFO_IMAGE") return data || { ok: false };   // NOIMG/RANGE la ket qua binh thuong, de client xu ly
  if (!data || data.ok === false || data.error || !Array.isArray(data.items)) throw new Error(String((data && (data.error || data.message)) || "Chưa tải được thông tin sản phẩm."));
  return { items: data.items };
}

// Bang gia PHANG cho Mèo AI 💰 — GAS action:'priceCatalogFlat' (GET, chi doc; GAS cache 10 phut). Cung nguon voi o chon san pham khi Tao don tren CRM.
async function handleGetPriceCatalog() {
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) throw new Error("Chưa cấu hình URL Web App GAS.");
  const sep = cfg.gasUrl.includes("?") ? "&" : "?";
  let data;
  try { data = await (await fetch(cfg.gasUrl + sep + "action=priceCatalogFlat", { redirect: "follow" })).json(); }
  catch (e) { throw new Error("Không gọi được GAS: " + e.message); }
  if (!data || data.ok === false || data.error || !Array.isArray(data.items)) throw new Error(String((data && (data.error || data.message)) || "Chưa tải được bảng giá."));
  return { items: data.items };
}

// Hoi AI ve GIA (van ngan) — GAS action:'priceQa' (POST). Gia luon lay tu bang gia DANH_MUC (backend), AI chi dien dat lai ngan gon;
// khong tim thay san pham thi backend KHONG goi AI (tra goi y ten); AI loi thi backend tra danh sach gia chinh xac (aiError). Luon di qua GAS
// (can doc Sheet gia) — KHONG dung AI rieng cua CS (aiProvider/aiApiKey) vi AI rieng khong co du lieu gia.
async function handleAskPrice(payload) {
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) throw new Error("Chưa cấu hình URL Web App GAS.");
  const q = String(payload?.q || "").trim().slice(0, 200);
  if (!q) throw new Error("Thiếu câu hỏi.");
  let data;
  try {
    const res = await fetch(cfg.gasUrl, { method: "POST", body: JSON.stringify({ action: "priceQa", q, ...(await _aiTokenField_()) }), headers: { "Content-Type": "text/plain" } });
    data = await res.json();
  } catch (e) { throw new Error("Không gọi được GAS: " + e.message); }
  if (!data || data.ok === false || data.error) {
    const err = String((data && (data.error || data.message)) || "Lỗi GAS không rõ");
    throw new Error(/unknown action|priceQa/i.test(err) ? err + " (GAS chưa lên bản có 'Hỏi AI về giá' — chờ deploy xong rồi thử lại)" : err);
  }
  return { found: !!data.found, text: data.text || "", provider: data.provider || "", aiError: data.aiError || "", suggestions: Array.isArray(data.suggestions) ? data.suggestions : [] };
}

// Mèo AI (pancake-meo-ai.js) chế độ 📦 Tồn kho: GET action=tonKhoAsk&q=<tên SP>&force=1 (y hệt tab Tồn kho của dock CRM js/38 proStockRequest_). Chỉ ĐỌC, không cần token.
async function handleAskStock(payload) {
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) throw new Error("Chưa cấu hình URL Web App GAS.");
  const q = String(payload?.q || "").trim().slice(0, 200);
  if (!q) throw new Error("Thiếu câu hỏi.");
  let data;
  try {
    const res = await fetch(cfg.gasUrl + (cfg.gasUrl.includes("?") ? "&" : "?") + "action=tonKhoAsk&force=1&q=" + encodeURIComponent(q));
    data = await res.json();
  } catch (e) { throw new Error("Không gọi được GAS: " + e.message); }
  if (!data || data.ok === false || data.error) throw new Error(String((data && (data.error || data.message)) || "Lỗi GAS không rõ"));
  return { text: String(data.text || "Chưa rõ mặt hàng.") };
}

// Tra cuu CTKM theo tu khoa — action:'ctkmSearch' (GET, chi doc). Cung co che voi
// handleGetPrice o tren, chi doi sang sheet CTKM. Ten rieng (khac handleGetCtkm() ben duoi,
// vom load nguyen van cho "Soan don") de tranh dam ten ham (function hoisting se de 1 ham
// ghi de ham kia neu trung ten).
// GET chatCoach: payload { conv } = ma hoi thoai Pancake (tham so c_id tren URL = <page_id>_<psid>). Chi DOC.
// Tra ve nguyen object cua GAS (reminders[], steps[], ctkm[]...). found:false / loi AUTH -> nem loi de content script AN the (khong lam phien sale).
async function handleGetChatCoach(payload) {
  const conv = String((payload && payload.conv) || "").trim();
  if (!conv) throw new Error("Thieu ma hoi thoai (c_id).");
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) throw new Error("Chưa cấu hình URL Web App GAS.");
  const url = cfg.gasUrl + (cfg.gasUrl.includes("?") ? "&" : "?") + "action=chatCoach&conv=" + encodeURIComponent(conv);
  const res = await fetch(url, { method: "GET", redirect: "follow" });
  const data = await res.json();
  if (!data || data.ok === false || data.error) throw new Error((data && (data.error || data.code)) || "GAS khong tra ket qua.");
  return data;
}

async function handleGetCtkmSearch(payload) {
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) throw new Error("Chưa cấu hình URL Web App GAS.");

  const q = payload?.q || "";
  const sep = cfg.gasUrl.includes("?") ? "&" : "?";
  const url = cfg.gasUrl + sep + "action=ctkmSearch" + (q ? "&q=" + encodeURIComponent(q) : "");
  const res = await fetch(url, { redirect: "follow" });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return { rows: data.rows || [], total: data.total || 0 };
}

// Danh sach phang san pham + link anh — action:'productImageFlat' (GET, chi doc). Tra ve
// { items: [{n,t,m,s,c,img}, ...] } — FE tu loc cascading (Nhom SP -> Ten SP -> Size -> Chat
// lieu) giong het "Soan don", roi goi handleGetDriveImage voi dung link cua dong da chon.
async function handleGetProductImageFlat() {
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) throw new Error("Chưa cấu hình URL Web App GAS.");

  const sep = cfg.gasUrl.includes("?") ? "&" : "?";
  const url = cfg.gasUrl + sep + "action=productImageFlat";
  const res = await fetch(url, { redirect: "follow" });
  const data = await res.json();
  if (!data.ok) throw new Error(data.error || "Không tải được danh sách sản phẩm.");
  return { items: data.items || [] };
}

// Doc 1 anh THEO DUNG link — action:'driveImageFromLink' (GET, chi doc). Tra ve { imageLink,
// image: {base64,mimeType,name} | null } — image=null nghia la khong doc duoc anh tu Drive
// (chua chia se/qua 3MB/link hong) nhung VAN co imageLink de CS tu mo xem.
async function handleGetDriveImage(payload) {
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) throw new Error("Chưa cấu hình URL Web App GAS.");

  const link = payload?.link || "";
  if (!link) throw new Error("Thiếu link ảnh.");
  const sep = cfg.gasUrl.includes("?") ? "&" : "?";
  const url = cfg.gasUrl + sep + "action=driveImageFromLink&link=" + encodeURIComponent(link);
  const res = await fetch(url, { redirect: "follow" });
  const data = await res.json();
  if (!data.ok) throw new Error(data.error || "Không đọc được ảnh.");
  return data;
}

async function handlePlib(type, payload) {
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) throw new Error("Chưa cấu hình URL Web App GAS.");
  const sep = cfg.gasUrl.includes("?") ? "&" : "?";
  const query = type === "GET_PLIB_IMAGE"
    ? "action=plibImage&id=" + encodeURIComponent(payload?.id || "") + "&w=" + encodeURIComponent(payload?.w || "")
    : "action=plibProduct&q=" + encodeURIComponent(payload?.q || "");
  const res = await fetch(cfg.gasUrl + sep + query, { redirect: "follow" });
  const data = await res.json();
  if (!data.ok) throw new Error(data.error || "Không đọc được Thư viện sản phẩm.");
  return data;
}

async function handleGetPriceFlat() {
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) throw new Error("Chưa cấu hình URL Web App GAS.");
  const sep = cfg.gasUrl.includes("?") ? "&" : "?";
  const res = await fetch(cfg.gasUrl + sep + "action=priceCatalogFlat", { redirect: "follow" });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  // GAS ban cu khong biet action nay se tra ve du lieu mac dinh (khong co items) -> bao de client lui ve che do tim truc tiep
  if (!Array.isArray(data.items)) throw new Error("GAS_NO_FLAT");
  return { items: data.items };
}

async function handleGetPriceTree() {
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) throw new Error("Chưa cấu hình URL Web App GAS.");
  const sep = cfg.gasUrl.includes("?") ? "&" : "?";
  const res = await fetch(cfg.gasUrl + sep + "action=priceCatalogTree", { redirect: "follow" });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return { groups: data.groups || [], priceKeys: data.priceKeys || [] };
}

async function handleGetCtkm() {
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) throw new Error("Chưa cấu hình URL Web App GAS.");
  const sep = cfg.gasUrl.includes("?") ? "&" : "?";
  const res = await fetch(cfg.gasUrl + sep + "action=ctkmCatalog", { redirect: "follow" });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  // GAS ban cu chua co action nay se tra ve {} (khong co rows) -> bao rieng de client biet ma an panel di, khong bao loi om
  if (!Array.isArray(data.rows)) throw new Error("GAS_NO_CTKM");
  return { rows: data.rows };
}

async function handleGetCombos() {
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) throw new Error("Chưa cấu hình URL Web App GAS.");
  const sep = cfg.gasUrl.includes("?") ? "&" : "?";
  const res = await fetch(cfg.gasUrl + sep + "action=comboList", { redirect: "follow" });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  // GAS ban cu chua co action comboList tra {} (khong co rows) -> bao rieng de client an khoi combo, khong bao loi om
  if (!Array.isArray(data.rows)) throw new Error("GAS_NO_COMBO");
  if (data.ok === false) throw new Error(data.error || "GAS_NO_COMBO");
  return { rows: data.rows };
}

async function handleGetPromoConfig() {
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) throw new Error("Chưa cấu hình URL Web App GAS.");
  const sep = cfg.gasUrl.includes("?") ? "&" : "?";
  const res = await fetch(cfg.gasUrl + sep + "action=getSettings&keys=promoConfig", { redirect: "follow" });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return { promoConfig: (data.values || {}).promoConfig || null };
}

async function handleGetKnowledge() {
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) throw new Error("Chưa cấu hình URL Web App GAS.");
  const res = await fetch(cfg.gasUrl, {
    method: "POST",
    body: JSON.stringify({ action: "getKnowledge" }),
    redirect: "follow"
  });
  const data = await res.json();
  if (!data.ok) throw new Error(data.error || "Lỗi không rõ");
  return { menhTable: data.menhTable || null, canned: data.canned || [], menhContent: data.menhContent || null };
}

async function _postGas_(body) {
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) throw new Error("Chưa cấu hình URL Web App GAS.");
  const res = await fetch(cfg.gasUrl, { method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "text/plain" } });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return data;
}
// NGUYEN NHAN GOC mau cua admin (duyenht) van "Cho duyet" khi tao tren Pancake AI: request KHONG kem token/khoa nen server coi la extension an danh
// (ten CS tu khai) => luon 'pending'. KHONG the tin "ten = duyenht" de tu duyet (ai cung go duoc ten do trong Cai dat extension).
// Cach dung: admin da dang nhap o Cai dat extension (pkApprover, token phien that) -> gui kem token de server nhan ra VAI TRO THAT 'admin' => luu 'approved' ngay.
// Chua dang nhap / token het han -> khong kem token, mau van vao 'Cho duyet' nhu truoc (khong loi).
async function _apprTokenField_() {
  try { const a = await _apprGet_(); return a && a.token ? { token: a.token } : {}; } catch (_) { return {}; }
}
async function handleLuckyCreate(p) {
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) throw new Error("Chưa cấu hình URL Web App GAS.");
  const cs = String(p?.saleName || "").trim();
  const body = { action: "luckyCreate", phone: String(p?.phone || ""), date: String(p?.date || ""), n: Number(p?.n), name: String(p?.name || ""), saleName: cs, userName: cs };
  let res;
  try { res = await fetch(cfg.gasUrl, { method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "text/plain" } }); }
  catch (e) { throw new Error("Không gọi được GAS: " + e.message); }
  const data = await res.json();
  if (!data) throw new Error("GAS không trả lời.");
  return data;
}
async function handleLuckyByPhone(p) {
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) throw new Error("Chưa cấu hình URL Web App GAS.");
  const cs = String(p?.saleName || "").trim();
  const body = { action: "luckyByPhone", phone: String(p?.phone || ""), saleName: cs, userName: cs };
  let res;
  try { res = await fetch(cfg.gasUrl, { method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "text/plain" } }); }
  catch (e) { throw new Error("Không gọi được GAS: " + e.message); }
  const data = await res.json();
  if (!data) throw new Error("GAS không trả lời.");
  return data;
}
async function handleSaveMessageTemplate(t) {
  return _postGas_({ action: "saveMessageTemplate", ...(await _apprTokenField_()), template: {
    id: t?.id || "", title: t?.title || "", content: t?.content || "", tags: t?.tags || "",
    product: t?.product || "", nhom: t?.nhom || "", topic: t?.topic || "", createdBy: t?.createdBy || "", ...(typeof t?.abbr === "string" ? { abbr: t.abbr } : {}),
    // dinh kem THEO TUNG KHOI (anh/file/audio + co yeu cau dia chi) — chi gui khi cua so tao mau co extra; khong gui = server giu nguyen
    ...(t && t.extra && typeof t.extra === "object" ? { extra: t.extra } : {})
  } });
}
// Upload 1 tep dinh kem cua mau (anh da nen / audio / PDF...) len Drive qua GAS uploadTemplateImage. Request tu gan khoa ek o lop fetch chung, nen nhan vien chua dang nhap van upload duoc.
async function handleUploadTemplateFile(p) {
  const base64 = String(p?.base64 || "");
  if (!base64) throw new Error("Thiếu dữ liệu tệp.");
  return _postGas_({ action: "uploadTemplateImage", ...(await _apprTokenField_()), imageBase64: base64, filename: String(p?.name || "").slice(0, 100), mimeType: String(p?.mime || "") });
}
async function handleDeleteMessageTemplate(p) {
  // createdBy: server chi cho xoa mau CHUA DUYET cua chinh nguoi do; admin da dang nhap (kem token) xoa duoc ca mau da duyet.
  return _postGas_({ action: "deleteMessageTemplate", ...(await _apprTokenField_()), id: p?.id || "", createdBy: p?.createdBy || "" });
}

// Viet tat — action:'vietTat' (GET, chi doc). Them/sua/xoa o CRM (tab Zalo AI). by=<ten CS> de lay them cac muc RIENG cua nguoi dung nay (server chi tra muc chung + muc cua chinh ten do).
async function handleGetVietTat() {
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) throw new Error("Chưa cấu hình URL Web App GAS.");
  const sep = cfg.gasUrl.includes("?") ? "&" : "?";
  const res = await fetch(cfg.gasUrl + sep + "action=vietTat&by=" + encodeURIComponent(cfg.csName || ""), { redirect: "follow" });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  const out = { snippets: Array.isArray(data.snippets) ? data.snippets : [] };
  if (data.saleMap && typeof data.saleMap === "object" && !Array.isArray(data.saleMap)) out.saleMap = data.saleMap;   // mã sale 1-6 do admin gán ở CRM (GAS Settings vtSaleMap) → bộ lọc bảng \ dùng tên này
  return out;
}

async function handleGetComboImage(id) {
  id = String(id || "");
  if (!/^[A-Za-z0-9_-]{15,}$/.test(id)) throw new Error("ID ảnh không hợp lệ.");
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) throw new Error("Chưa cấu hình URL Web App GAS.");
  const sep = cfg.gasUrl.includes("?") ? "&" : "?";
  const res = await fetch(cfg.gasUrl + sep + "action=comboImage&id=" + encodeURIComponent(id), { redirect: "follow" });
  const data = await res.json();
  if (data.error || data.ok === false) throw new Error(/unknown action|comboImage/i.test(String(data.error || "")) ? String(data.error) + " (GAS chưa lên bản có ảnh combo — chờ deploy xong rồi thử lại)" : (data.error || "Không lấy được ảnh combo."));
  if (!data.base64) throw new Error("Máy chủ không trả dữ liệu ảnh.");
  return { base64: data.base64, mimeType: data.mimeType || "image/jpeg" };
}
async function handleGetTemplateFile(id) {
  id = String(id || "");
  if (!/^[A-Za-z0-9_-]{15,}$/.test(id)) throw new Error("ID tệp không hợp lệ.");
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) throw new Error("Chưa cấu hình URL Web App GAS.");
  const sep = cfg.gasUrl.includes("?") ? "&" : "?";
  const res = await fetch(cfg.gasUrl + sep + "action=templateFile&id=" + encodeURIComponent(id), { redirect: "follow" });
  const data = await res.json();
  if (data.error || data.ok === false) throw new Error(/unknown action|templateFile/i.test(String(data.error || "")) ? String(data.error) + " (GAS chưa lên bản có tệp đính kèm của mẫu — chờ deploy xong rồi thử lại)" : (data.error || "Không lấy được tệp đính kèm."));
  if (!data.base64) throw new Error("Máy chủ không trả dữ liệu tệp.");
  return { base64: data.base64, mimeType: data.mimeType || "application/octet-stream", name: data.name || "" };
}
async function handleSaveVietTat(p) {
  p = p || {};
  const settings = await chrome.storage.sync.get(null);
  const by = String(settings.csName || "").trim();
  const options = (Array.isArray(p.options) ? p.options : []).map((x) => String(x == null ? "" : x));
  if (!options.some((x) => x.trim())) throw new Error("Nội dung không được để trống.");
  const base = { abbr: String(p.abbr || ""), keyword: String(p.keyword || ""), options };
  const imgs = Array.isArray(p.images) ? p.images : [], auds = Array.isArray(p.audios) ? p.audios : [];
  const teamItem = p.scope === "team" || !!p.fromTpl;
  if (!teamItem) {   // mục RIÊNG: lưu ngay tại chỗ (gửi lại ảnh/ghi âm — server ghi đè cột ảnh nếu thiếu); có thể đổi cả thư mục/chủ đề
    if (!by) throw new Error("Chưa biết bạn là ai — nhập Tên CS trong Cài đặt extension rồi thử lại.");
    await _postGas_({ action: "saveVietTat", by, snippet: { ...base, id: String(p.id || ""), nhom: String(p.nhom || ""), scope: "me", images: imgs, audios: auds } });
    return { mode: "saved" };
  }
  // Mục CHUNG / mẫu tin CRM. as: 'me' = chỉ BẢN RIÊNG (baseId = mục chung gốc, server ẩn bản gốc với riêng người này) · 'both' = bản riêng + đề xuất admin · 'team'/trống = đề xuất (admin đã đăng nhập → duyệt ngay cho cả team).
  const as = p.as === "me" || p.as === "both" ? p.as : "team";
  if (as === "me" || as === "both") {
    if (!by) throw new Error("Chưa biết bạn là ai — nhập Tên CS trong Cài đặt extension rồi thử lại.");
    await _postGas_({ action: "saveVietTat", by, snippet: { ...base, id: "", baseId: String(p.id || ""), nhom: String(p.nhom || ""), scope: "me", images: imgs, audios: auds } });   // dính từ cấm → server từ chối ở đây
    if (as === "me") return { mode: "saved-me" };
  }
  const appr = as === "both" ? null : await _apprGet_();   // 'both' luôn đi đường đề xuất (bản riêng đã lưu); admin chọn 'team' mới duyệt ngay
  if (!appr && !by) throw new Error("Chưa biết bạn là ai — nhập Tên CS trong Cài đặt extension rồi thử lại.");
  const proposal = { action: "vietTatPropose", targetId: String(p.id || ""), ...base, ...(p.nhom !== undefined ? { nhom: String(p.nhom || "") } : {}), baseUpdatedAt: String(p.updatedAt || ""), by, ...(appr ? { token: appr.token } : {}) };
  let r;
  try { r = await _postGas_(proposal); }
  catch (e) { if (as === "both") return { mode: "saved-me", note: "chưa gửi được đề xuất: " + String(e?.message || e) }; throw e; }   // 'both': bản riêng đã lưu, đề xuất lỗi → báo rõ, không mất bản riêng
  if (!appr) return { mode: as === "both" ? "saved-me-proposed" : "proposed" };
  try { await _postGas_({ action: "vietTatDecide", token: appr.token, id: r.id, decision: "approve" }); return { mode: "saved" }; }
  catch (e) { return { mode: "proposed", note: "chưa tự duyệt được: " + String(e?.message || e) }; }
}
// Viet tat — TAI ANH / GHI AM len Drive tu hop "Them viet tat" (2026-12-16): dung action CRM san co vietTatUploadImage / vietTatUploadAudio (can ten CS = by).
async function handleUploadVietTat(p) {
  p = p || {};
  const settings = await chrome.storage.sync.get(null);
  const by = String(settings.csName || "").trim();
  if (!by) throw new Error("Chưa biết bạn là ai — nhập Tên CS trong Cài đặt extension rồi thử lại.");
  const img = p.kind === "img";
  if (!p.base64) throw new Error("Tệp rỗng.");
  const d = await _postGas_({ action: img ? "vietTatUploadImage" : "vietTatUploadAudio", by, name: String(p.name || ""), mimeType: String(p.mimeType || ""), base64: String(p.base64) });
  if (!d || !d.id) throw new Error((d && d.error) || "tải lên thất bại");
  return { id: d.id, name: d.name || String(p.name || "") };
}
async function handleDeleteVietTat(p) {
  const settings = await chrome.storage.sync.get(null);
  const by = String(settings.csName || "").trim(), id = String(p?.id || "");
  if (!by) throw new Error("Chưa biết bạn là ai — nhập Tên CS trong Cài đặt extension rồi thử lại.");
  if (!/^vt_/.test(id)) throw new Error("Chỉ bỏ được bản riêng của bạn.");
  await _postGas_({ action: "deleteVietTat", by, id });
  return { mode: "deleted" };
}
async function handleGetVietTatImage(id) {
  id = String(id || "");
  if (!/^[A-Za-z0-9_-]{15,}$/.test(id)) throw new Error("ID ảnh không hợp lệ.");
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) throw new Error("Chưa cấu hình URL Web App GAS.");
  const sep = cfg.gasUrl.includes("?") ? "&" : "?";
  const res = await fetch(cfg.gasUrl + sep + "action=vietTatImage&id=" + encodeURIComponent(id) + "&by=" + encodeURIComponent(cfg.csName || ""), { redirect: "follow" });
  const data = await res.json();
  if (data.error || data.ok === false) throw new Error(data.error || "Không lấy được ảnh.");
  if (!data.base64) throw new Error("Máy chủ không trả dữ liệu ảnh.");
  return { base64: data.base64, mimeType: data.mimeType || "image/jpeg" };
}

// Thu vien mau tin nhan tu van khach — action:'messageTemplates' (GET, chi doc). Form them/sua/
// xoa nam ben CRM (tab Zalo AI); extension nay chi hien thi de CS xem/chen nhanh khi chat.
async function handleGetMessageTemplates() {
  const settings = await chrome.storage.sync.get(null);
  const cfg = { ...DEFAULT_SETTINGS, ...settings };
  if (!cfg.gasUrl) throw new Error("Chưa cấu hình URL Web App GAS.");
  const sep = cfg.gasUrl.includes("?") ? "&" : "?";
  // by=<ten CS>: de CS thay them cac mau CUA MINH dang cho duyet / bi tu choi (server van chi tra mau DA DUYET cua nguoi khac).
  const res = await fetch(cfg.gasUrl + sep + "action=messageTemplates&by=" + encodeURIComponent(cfg.csName || ""), { redirect: "follow" });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return { templates: data.templates || [] };
}
