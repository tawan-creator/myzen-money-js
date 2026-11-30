/* MYZEN MONEY - International Transfer language layer */
(() => {
  "use strict";
  const dictionaries = {
    my: {
      "Dashboard ↗":"Dashboard ↗","← Back to Send Money":"← ငွေလွှဲစာမျက်နှာသို့ ပြန်သွားရန်",
      "MYZEN MONEY TRANSFER":"MYZEN MONEY ငွေလွှဲဝန်ဆောင်မှု","International Transfer 🌍":"နိုင်ငံတကာ ငွေလွှဲခြင်း 🌍",
      "Send money between Thailand and Myanmar with a simple transfer request.":"ထိုင်းနိုင်ငံနှင့် မြန်မာနိုင်ငံအကြား ငွေလွှဲတောင်းဆိုမှုကို လွယ်ကူစွာ ပြုလုပ်နိုင်ပါသည်။",
      "CROSS-BORDER TRANSFER":"နိုင်ငံဖြတ်ကျော် ငွေလွှဲခြင်း","Thailand ↔ Myanmar":"ထိုင်း ↔ မြန်မာ",
      "Enter the recipient's bank details and transfer amount. Your request will be reviewed by the administrator.":"လက်ခံသူ၏ ဘဏ်အချက်အလက်နှင့် ငွေလွှဲမည့်ပမာဏကို ဖြည့်ပါ။ သင့်တောင်းဆိုမှုကို Admin မှ စစ်ဆေးအတည်ပြုပါမည်။",
      "Transfer Details":"ငွေလွှဲအချက်အလက်","Complete the information below":"အောက်ပါအချက်အလက်များကို ဖြည့်ပါ","Loading account...":"အကောင့်အချက်အလက် ဖွင့်နေသည်...",
      "Loading transfer route...":"ငွေလွှဲလမ်းကြောင်း ဖွင့်နေသည်...","Sending Country":"ပို့မည့်နိုင်ငံ","Receiving Country":"လက်ခံမည့်နိုင်ငံ",
      "Recipient Bank":"လက်ခံသူ၏ဘဏ်","Loading banks...":"ဘဏ်စာရင်း ဖွင့်နေသည်...","Select Recipient Bank":"လက်ခံမည့်ဘဏ်ကို ရွေးပါ",
      "Recipient Bank Account Number":"လက်ခံသူ၏ ဘဏ်အကောင့်နံပါတ်","Enter bank account number":"ဘဏ်အကောင့်နံပါတ် ဖြည့်ပါ",
      "Account Holder Name":"အကောင့်ပိုင်ရှင်အမည်","Name registered with the bank":"ဘဏ်တွင် မှတ်ပုံတင်ထားသော အမည်",
      "Recipient Phone Number":"လက်ခံသူ ဖုန်းနံပါတ်","Recipient phone number":"လက်ခံသူ၏ ဖုန်းနံပါတ် ဖြည့်ပါ",
      "Sending Amount":"ပို့မည့်ငွေပမာဏ","Enter sending amount":"ပို့မည့်ငွေပမာဏ ဖြည့်ပါ","Sending Currency":"ပို့မည့်ငွေကြေး",
      "Receive Amount":"လက်ခံရရှိမည့်ငွေပမာဏ","Receive amount":"လက်ခံရရှိမည့်ငွေပမာဏ","Exchange rate will appear here.":"ငွေလဲနှုန်းကို ဤနေရာတွင် ပြသပါမည်။",
      "Additional Note (Optional)":"ထပ်ဆောင်းမှတ်ချက် (မဖြစ်မနေမဟုတ်ပါ)","Additional information":"ထပ်ဆောင်းအချက်အလက်",
      "Demo exchange rates are used for calculation. Fees and final payment will be confirmed by the administrator. Submitting this form does not execute an actual bank transfer.":"တွက်ချက်မှုအတွက် စမ်းသပ်ငွေလဲနှုန်းကို အသုံးပြုထားပါသည်။ ဝန်ဆောင်ခနှင့် နောက်ဆုံးငွေပေးချေမှုကို Admin မှ အတည်ပြုပါမည်။ ဤဖောင်တင်သွင်းခြင်းသည် အမှန်တကယ် ဘဏ်ငွေလွှဲခြင်း မဟုတ်ပါ။",
      "Loading Account...":"အကောင့်ဖွင့်နေသည်...","My Transfer Requests":"ကျွန်ုပ်၏ ငွေလွှဲတောင်းဆိုမှုများ","Track your transfer request status":"ငွေလွှဲတောင်းဆိုမှု အခြေအနေကို စစ်ဆေးရန်",
      "Loading transfer history...":"ငွေလွှဲမှတ်တမ်း ဖွင့်နေသည်...","No transfer requests yet.":"ငွေလွှဲတောင်းဆိုမှု မရှိသေးပါ။",
      "Exchange Rate Unavailable":"ငွေလဲနှုန်း မရရှိနိုင်ပါ","Submit Transfer Request":"ငွေလွှဲတောင်းဆိုမှု တင်သွင်းရန်",
      "Loading Admin exchange rate...":"Admin ၏ ငွေလဲနှုန်းကို ဖွင့်နေသည်...","Unable to load exchange rates.":"ငွေလဲနှုန်း ဖွင့်မရပါ။",
      "User profile not found.":"အသုံးပြုသူအကောင့် မတွေ့ပါ။","Transfer route unavailable.":"ငွေလွှဲလမ်းကြောင်း မရရှိနိုင်ပါ။",
      "Transfer is not available.":"ဤငွေလွှဲဝန်ဆောင်မှုကို လက်ရှိအသုံးမပြုနိုင်ပါ။","Unsupported transfer route.":"မပံ့ပိုးသော ငွေလွှဲလမ်းကြောင်းဖြစ်သည်။",
      "Account Not Found":"အကောင့် မတွေ့ပါ","Account Not Approved":"အကောင့် အတည်မပြုရသေးပါ","Unsupported Country":"မပံ့ပိုးသော နိုင်ငံဖြစ်သည်",
      "Checking Latest Rate...":"နောက်ဆုံးငွေလဲနှုန်းကို စစ်ဆေးနေသည်...","© 2026 MYZEN MONEY. All rights reserved.":"© 2026 MYZEN MONEY။ မူပိုင်ခွင့်အားလုံး ရယူထားသည်။",
      "Reference:":"ကိုးကားနံပါတ်:","Status:":"အခြေအနေ:","PENDING":"စောင့်ဆိုင်းဆဲ","APPROVED":"အတည်ပြုပြီး","COMPLETED":"ပြီးဆုံး","REJECTED":"ပယ်ချပြီး",
      "Sending":"ပို့နေသည်","Receiving":"လက်ခံနေသည်"
    },
    th: {
      "Dashboard ↗":"แดชบอร์ด ↗","← Back to Send Money":"← กลับไปหน้าโอนเงิน",
      "MYZEN MONEY TRANSFER":"บริการโอนเงิน MYZEN MONEY","International Transfer 🌍":"โอนเงินระหว่างประเทศ 🌍",
      "Send money between Thailand and Myanmar with a simple transfer request.":"ส่งเงินระหว่างประเทศไทยและเมียนมาร์ได้ง่าย ๆ ด้วยคำขอโอนเงิน",
      "CROSS-BORDER TRANSFER":"การโอนเงินข้ามประเทศ","Thailand ↔ Myanmar":"ไทย ↔ เมียนมาร์",
      "Enter the recipient's bank details and transfer amount. Your request will be reviewed by the administrator.":"กรอกรายละเอียดบัญชีธนาคารของผู้รับและจำนวนเงิน คำขอของคุณจะได้รับการตรวจสอบจากผู้ดูแลระบบ",
      "Transfer Details":"รายละเอียดการโอน","Complete the information below":"กรอกข้อมูลด้านล่างให้ครบถ้วน","Loading account...":"กำลังโหลดบัญชี...",
      "Loading transfer route...":"กำลังโหลดเส้นทางการโอน...","Sending Country":"ประเทศต้นทาง","Receiving Country":"ประเทศปลายทาง",
      "Recipient Bank":"ธนาคารผู้รับ","Loading banks...":"กำลังโหลดรายชื่อธนาคาร...","Select Recipient Bank":"เลือกธนาคารผู้รับ",
      "Recipient Bank Account Number":"เลขบัญชีธนาคารผู้รับ","Enter bank account number":"กรอกเลขบัญชีธนาคาร",
      "Account Holder Name":"ชื่อเจ้าของบัญชี","Name registered with the bank":"ชื่อที่ลงทะเบียนกับธนาคาร",
      "Recipient Phone Number":"เบอร์โทรศัพท์ผู้รับ","Recipient phone number":"กรอกเบอร์โทรศัพท์ผู้รับ",
      "Sending Amount":"จำนวนเงินที่ส่ง","Enter sending amount":"กรอกจำนวนเงินที่ต้องการส่ง","Sending Currency":"สกุลเงินต้นทาง",
      "Receive Amount":"จำนวนเงินที่ได้รับ","Receive amount":"จำนวนเงินที่ได้รับ","Exchange rate will appear here.":"อัตราแลกเปลี่ยนจะแสดงที่นี่",
      "Additional Note (Optional)":"หมายเหตุเพิ่มเติม (ไม่บังคับ)","Additional information":"ข้อมูลเพิ่มเติม",
      "Demo exchange rates are used for calculation. Fees and final payment will be confirmed by the administrator. Submitting this form does not execute an actual bank transfer.":"ใช้อัตราแลกเปลี่ยนตัวอย่างในการคำนวณ ค่าธรรมเนียมและยอดชำระสุดท้ายจะได้รับการยืนยันจากผู้ดูแลระบบ การส่งแบบฟอร์มนี้ไม่ได้เป็นการโอนเงินจริง",
      "Loading Account...":"กำลังโหลดบัญชี...","My Transfer Requests":"คำขอโอนเงินของฉัน","Track your transfer request status":"ติดตามสถานะคำขอโอนเงิน",
      "Loading transfer history...":"กำลังโหลดประวัติการโอน...","No transfer requests yet.":"ยังไม่มีคำขอโอนเงิน",
      "Exchange Rate Unavailable":"ไม่สามารถใช้อัตราแลกเปลี่ยนได้","Submit Transfer Request":"ส่งคำขอโอนเงิน",
      "Loading Admin exchange rate...":"กำลังโหลดอัตราแลกเปลี่ยนจากผู้ดูแลระบบ...","Unable to load exchange rates.":"ไม่สามารถโหลดอัตราแลกเปลี่ยนได้",
      "User profile not found.":"ไม่พบโปรไฟล์ผู้ใช้","Transfer route unavailable.":"ไม่สามารถใช้เส้นทางการโอนได้",
      "Transfer is not available.":"ไม่สามารถใช้บริการโอนเงินนี้ได้ในขณะนี้","Unsupported transfer route.":"ไม่รองรับเส้นทางการโอนนี้",
      "Account Not Found":"ไม่พบบัญชี","Account Not Approved":"บัญชียังไม่ได้รับการอนุมัติ","Unsupported Country":"ไม่รองรับประเทศนี้",
      "Checking Latest Rate...":"กำลังตรวจสอบอัตราล่าสุด...","© 2026 MYZEN MONEY. All rights reserved.":"© 2026 MYZEN MONEY สงวนลิขสิทธิ์",
      "Reference:":"เลขอ้างอิง:","Status:":"สถานะ:","PENDING":"รอดำเนินการ","APPROVED":"อนุมัติแล้ว","COMPLETED":"เสร็จสมบูรณ์","REJECTED":"ถูกปฏิเสธ",
      "Sending":"กำลังส่ง","Receiving":"กำลังรับ"
    }
  };
  const lang = () => { const v=localStorage.getItem('myzen_language')||'en'; return ['en','my','th'].includes(v)?v:'en'; };
  const originals = new WeakMap();
  const translate = value => {
    const dict=dictionaries[lang()]||{};
    if(dict[value]) return dict[value];
    // Translate common labels while preserving values appended by JS.
    for(const [en,translated] of Object.entries(dict)) {
      if(value.startsWith(en) && en.endsWith(':')) return translated + value.slice(en.length);
    }
    return value;
  };
  function translateText(node) {
    if(node.nodeType!==Node.TEXT_NODE) return;
    if(!originals.has(node)) originals.set(node,node.nodeValue);
    const original=originals.get(node), trimmed=original.trim();
    if(!trimmed) return;
    const leading=original.match(/^\s*/)?.[0]||'', trailing=original.match(/\s*$/)?.[0]||'';
    const next=translate(trimmed);
    if(node.nodeValue!==leading+next+trailing) node.nodeValue=leading+next+trailing;
  }
  function apply(root=document.body) {
    if(!root) return;
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    const nodes=[]; while(walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(translateText);
    const attrs=['placeholder','title','aria-label'];
    const elements=root.querySelectorAll?root.querySelectorAll('input,textarea,button,[title],[aria-label]'):[];
    elements.forEach(el=>attrs.forEach(attr=>{if(el.hasAttribute(attr)){const key='attr:'+attr;let map=el.__mzOriginalAttrs||(el.__mzOriginalAttrs={});if(!(attr in map))map[attr]=el.getAttribute(attr);el.setAttribute(attr,translate(map[attr]));}}));
    document.documentElement.lang=lang();
  }
  function start(){apply();const observer=new MutationObserver(records=>{for(const rec of records){if(rec.type==='characterData')translateText(rec.target);else rec.addedNodes.forEach(n=>{if(n.nodeType===Node.TEXT_NODE)translateText(n);else if(n.nodeType===Node.ELEMENT_NODE)apply(n);});}});observer.observe(document.body,{subtree:true,childList:true,characterData:true});window.addEventListener('storage',e=>{if(e.key==='myzen_language')apply();});window.addEventListener('myzen-language-change',()=>apply());}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
