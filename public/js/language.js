/* MYZEN MONEY - GLOBAL LANGUAGE SUPPORT (EN / MY / TH) */
(() => {
  "use strict";
  const DICT = {'Logout': {'my': 'အကောင့်ထွက်ရန်', 'th': 'ออกจากระบบ'}, 'Dashboard': {'my': 'ဒက်ရှ်ဘုတ်', 'th': 'แดชบอร์ด'}, 'Home': {'my': 'ပင်မ', 'th': 'หน้าหลัก'}, 'Send': {'my': 'ငွေပို့ရန်', 'th': 'ส่งเงิน'}, 'Send Money': {'my': 'ငွေပို့ရန်', 'th': 'ส่งเงิน'}, 'Receive': {'my': 'ငွေလက်ခံရန်', 'th': 'รับเงิน'}, 'Receive Money': {'my': 'ငွေလက်ခံရန်', 'th': 'รับเงิน'}, 'Deposit': {'my': 'ငွေသွင်းရန်', 'th': 'ฝากเงิน'}, 'Withdraw': {'my': 'ငွေထုတ်ယူရန်', 'th': 'ถอนเงิน'}, 'History': {'my': 'မှတ်တမ်း', 'th': 'ประวัติ'}, 'Settings': {'my': 'ဆက်တင်များ', 'th': 'การตั้งค่า'}, 'Profile': {'my': 'ကိုယ်ရေးအချက်အလက်', 'th': 'โปรไฟล์'}, 'My Profile': {'my': 'ကျွန်ုပ်၏ Profile', 'th': 'โปรไฟล์ของฉัน'}, 'View Profile': {'my': 'Profile ကြည့်ရန်', 'th': 'ดูโปรไฟล์'}, 'Back to Dashboard': {'my': 'Dashboard သို့ ပြန်သွားရန်', 'th': 'กลับไปแดชบอร์ด'}, 'Go to Deposit': {'my': 'ငွေသွင်းရန်သို့ သွားရန်', 'th': 'ไปหน้าฝากเงิน'}, 'YOUR PERSONAL WALLET': {'my': 'သင့်ကိုယ်ပိုင် Wallet', 'th': 'กระเป๋าเงินส่วนตัวของคุณ'}, 'Welcome to MYZEN MONEY': {'my': 'MYZEN MONEY မှ ကြိုဆိုပါသည်', 'th': 'ยินดีต้อนรับสู่ MYZEN MONEY'}, 'Manage your money easily, securely and conveniently.': {'my': 'သင့်ငွေကြေးကို လွယ်ကူ၊ လုံခြုံ၊ အဆင်ပြေစွာ စီမံခန့်ခွဲပါ။', 'th': 'จัดการเงินของคุณได้ง่าย ปลอดภัย และสะดวก'}, 'TOTAL WALLET BALANCE': {'my': 'Wallet လက်ကျန်ငွေစုစုပေါင်း', 'th': 'ยอดเงินคงเหลือทั้งหมด'}, 'Quick Actions': {'my': 'အမြန်လုပ်ဆောင်ချက်များ', 'th': 'เมนูด่วน'}, 'Manage your wallet': {'my': 'သင့် Wallet ကို စီမံရန်', 'th': 'จัดการกระเป๋าเงินของคุณ'}, 'Money Services': {'my': 'ငွေကြေးဝန်ဆောင်မှုများ', 'th': 'บริการทางการเงิน'}, 'Explore MYZEN MONEY services': {'my': 'MYZEN MONEY ဝန်ဆောင်မှုများကို လေ့လာရန်', 'th': 'สำรวจบริการ MYZEN MONEY'}, 'Scan QR': {'my': 'QR Scan ဖတ်ရန်', 'th': 'สแกน QR'}, 'Recent Transactions': {'my': 'လတ်တလော ငွေလွှဲမှတ်တမ်းများ', 'th': 'ธุรกรรมล่าสุด'}, 'Your latest wallet activities': {'my': 'သင့် Wallet ၏ နောက်ဆုံးလုပ်ဆောင်ချက်များ', 'th': 'กิจกรรมล่าสุดในกระเป๋าเงินของคุณ'}, 'View All': {'my': 'အားလုံးကြည့်ရန်', 'th': 'ดูทั้งหมด'}, 'No transactions yet': {'my': 'ငွေလွှဲမှတ်တမ်း မရှိသေးပါ။', 'th': 'ยังไม่มีธุรกรรม'}, 'Your recent transactions will appear here.': {'my': 'သင့်နောက်ဆုံးငွေလွှဲမှတ်တမ်းများ ဤနေရာတွင် ပေါ်လာပါမည်။', 'th': 'ธุรกรรมล่าสุดของคุณจะแสดงที่นี่'}, 'Simple. Secure. Convenient.': {'my': 'ရိုးရှင်းသည်။ လုံခြုံသည်။ အဆင်ပြေသည်။', 'th': 'ง่าย ปลอดภัย สะดวก'}, 'Transaction History': {'my': 'ငွေလွှဲမှတ်တမ်း', 'th': 'ประวัติธุรกรรม'}, 'Total Transactions': {'my': 'ငွေလွှဲမှု စုစုပေါင်း', 'th': 'ธุรกรรมทั้งหมด'}, 'All': {'my': 'အားလုံး', 'th': 'ทั้งหมด'}, 'International': {'my': 'နိုင်ငံတကာ', 'th': 'ระหว่างประเทศ'}, 'Refund': {'my': 'ငွေပြန်အမ်းမှု', 'th': 'คืนเงิน'}, 'Loading transactions...': {'my': 'ငွေလွှဲမှတ်တမ်းများ ဖွင့်နေသည်...', 'th': 'กำลังโหลดธุรกรรม...'}, 'Loading...': {'my': 'ဖွင့်နေသည်...', 'th': 'กำลังโหลด...'}, 'Loading account...': {'my': 'အကောင့်အချက်အလက် ဖွင့်နေသည်...', 'th': 'กำลังโหลดบัญชี...'}, 'Loading country...': {'my': 'နိုင်ငံ ဖွင့်နေသည်...', 'th': 'กำลังโหลดประเทศ...'}, 'Loading currency...': {'my': 'ငွေကြေးအမျိုးအစား ဖွင့်နေသည်...', 'th': 'กำลังโหลดสกุลเงิน...'}, 'Loading your wallet...': {'my': 'သင့် Wallet ကို ဖွင့်နေသည်...', 'th': 'กำลังโหลดกระเป๋าเงิน...'}, 'International Transfer': {'my': 'နိုင်ငံတကာ ငွေလွှဲခြင်း', 'th': 'โอนเงินระหว่างประเทศ'}, 'MYZEN MONEY TRANSFER': {'my': 'MYZEN MONEY ငွေလွှဲဝန်ဆောင်မှု', 'th': 'บริการโอนเงิน MYZEN MONEY'}, 'Send money between Thailand and Myanmar with a simple transfer request.': {'my': 'ရိုးရှင်းသော ငွေလွှဲတောင်းဆိုမှုဖြင့် ထိုင်းနှင့် မြန်မာအကြား ငွေပို့ပါ။', 'th': 'ส่งเงินระหว่างไทยและเมียนมาร์ด้วยคำขอโอนที่ง่ายดาย'}, 'CROSS-BORDER TRANSFER': {'my': 'နယ်စပ်ဖြတ်ကျော် ငွေလွှဲခြင်း', 'th': 'โอนเงินข้ามประเทศ'}, 'Transfer Details': {'my': 'ငွေလွှဲအသေးစိတ်', 'th': 'รายละเอียดการโอน'}, 'Complete the information below': {'my': 'အောက်ပါအချက်အလက်များကို ဖြည့်ပါ', 'th': 'กรอกข้อมูลด้านล่างให้ครบถ้วน'}, 'Sending Country': {'my': 'ငွေပို့မည့်နိုင်ငံ', 'th': 'ประเทศต้นทาง'}, 'Receiving Country': {'my': 'ငွေလက်ခံမည့်နိုင်ငံ', 'th': 'ประเทศปลายทาง'}, 'Recipient Bank': {'my': 'လက်ခံသူဘဏ်', 'th': 'ธนาคารผู้รับ'}, 'Recipient Bank Account Number': {'my': 'လက်ခံသူဘဏ်အကောင့်နံပါတ်', 'th': 'เลขบัญชีธนาคารผู้รับ'}, 'Account Holder Name': {'my': 'အကောင့်ပိုင်ရှင်အမည်', 'th': 'ชื่อเจ้าของบัญชี'}, 'Recipient Phone Number': {'my': 'လက်ခံသူဖုန်းနံပါတ်', 'th': 'หมายเลขโทรศัพท์ผู้รับ'}, 'Sending Amount': {'my': 'ပို့မည့်ငွေပမာဏ', 'th': 'จำนวนเงินที่ส่ง'}, 'Sending Currency': {'my': 'ပို့မည့်ငွေကြေး', 'th': 'สกุลเงินต้นทาง'}, 'Receive Amount': {'my': 'လက်ခံရရှိမည့်ငွေပမာဏ', 'th': 'จำนวนเงินที่ได้รับ'}, 'Exchange rate will appear here.': {'my': 'ငွေလဲနှုန်းကို ဤနေရာတွင် ပြသပါမည်။', 'th': 'อัตราแลกเปลี่ยนจะแสดงที่นี่'}, 'Additional Note (Optional)': {'my': 'အပိုမှတ်ချက် (မဖြစ်မနေမဟုတ်)', 'th': 'หมายเหตุเพิ่มเติม (ไม่บังคับ)'}, 'My Transfer Requests': {'my': 'ကျွန်ုပ်၏ ငွေလွှဲတောင်းဆိုမှုများ', 'th': 'คำขอโอนเงินของฉัน'}, 'Track your transfer request status': {'my': 'သင့်ငွေလွှဲတောင်းဆိုမှု အခြေအနေကို စစ်ဆေးရန်', 'th': 'ติดตามสถานะคำขอโอนเงินของคุณ'}, 'Receive money using your MYZEN MONEY QR Code': {'my': 'MYZEN MONEY QR Code ဖြင့် ငွေလက်ခံပါ', 'th': 'รับเงินด้วย QR Code ของ MYZEN MONEY'}, 'My Receive QR Code': {'my': 'ကျွန်ုပ်၏ ငွေလက်ခံ QR Code', 'th': 'QR Code รับเงินของฉัน'}, 'Scan this QR code to receive money': {'my': 'ငွေလက်ခံရန် ဤ QR Code ကို Scan ဖတ်ပါ', 'th': 'สแกน QR Code นี้เพื่อรับเงิน'}, 'Download QR Code': {'my': 'QR Code ဒေါင်းလုဒ်လုပ်ရန်', 'th': 'ดาวน์โหลด QR Code'}, 'My Receive Code': {'my': 'ကျွန်ုပ်၏ ငွေလက်ခံကုဒ်', 'th': 'รหัสรับเงินของฉัน'}, 'Copy Code': {'my': 'ကုဒ်ကူးယူရန်', 'th': 'คัดลอกรหัส'}, 'Full Name': {'my': 'အမည်အပြည့်အစုံ', 'th': 'ชื่อ-นามสกุล'}, 'Email': {'my': 'အီးမေးလ်', 'th': 'อีเมล'}, 'Email Address': {'my': 'အီးမေးလ်လိပ်စာ', 'th': 'ที่อยู่อีเมล'}, 'Phone': {'my': 'ဖုန်း', 'th': 'โทรศัพท์'}, 'Phone Number': {'my': 'ဖုန်းနံပါတ်', 'th': 'หมายเลขโทรศัพท์'}, 'Country': {'my': 'နိုင်ငံ', 'th': 'ประเทศ'}, 'Currency': {'my': 'ငွေကြေး', 'th': 'สกุลเงิน'}, 'Balance': {'my': 'လက်ကျန်ငွေ', 'th': 'ยอดเงินคงเหลือ'}, 'Account Status': {'my': 'အကောင့်အခြေအနေ', 'th': 'สถานะบัญชี'}, 'NRC / ID': {'my': 'မှတ်ပုံတင် / ID', 'th': 'บัตรประชาชน / ID'}, 'Account Information': {'my': 'အကောင့်အချက်အလက်', 'th': 'ข้อมูลบัญชี'}, 'View your personal information and wallet details.': {'my': 'ကိုယ်ရေးအချက်အလက်နှင့် Wallet အသေးစိတ်ကို ကြည့်ရန်။', 'th': 'ดูข้อมูลส่วนตัวและรายละเอียดกระเป๋าเงิน'}, 'Login Email': {'my': 'Login အီးမေးလ်', 'th': 'อีเมลเข้าสู่ระบบ'}, 'SECURITY': {'my': 'လုံခြုံရေး', 'th': 'ความปลอดภัย'}, 'Change Password': {'my': 'Password ပြောင်းရန်', 'th': 'เปลี่ยนรหัสผ่าน'}, 'Receive a password reset link through your email.': {'my': 'Password ပြန်လည်သတ်မှတ်ရန် Link ကို Email မှတစ်ဆင့် ပို့ပေးပါမည်။', 'th': 'รับลิงก์รีเซ็ตรหัสผ่านทางอีเมล'}, 'Send Password Reset Email': {'my': 'Password Reset Email ပို့ရန်', 'th': 'ส่งอีเมลรีเซ็ตรหัสผ่าน'}, 'PREFERENCES': {'my': 'စိတ်ကြိုက်ဆက်တင်များ', 'th': 'การตั้งค่าทั่วไป'}, 'Language': {'my': 'ဘာသာစကား', 'th': 'ภาษา'}, 'Select your preferred language.': {'my': 'နှစ်သက်ရာ ဘာသာစကားကို ရွေးချယ်ပါ။', 'th': 'เลือกภาษาที่คุณต้องการ'}, 'Appearance': {'my': 'အသွင်အပြင်', 'th': 'รูปแบบหน้าจอ'}, 'Choose Light Mode or Dark Mode.': {'my': 'Light Mode သို့မဟုတ် Dark Mode ကို ရွေးချယ်ပါ။', 'th': 'เลือกระหว่างโหมดสว่างหรือโหมดมืด'}, 'Light Mode': {'my': 'အလင်းရောင်', 'th': 'โหมดสว่าง'}, 'Dark Mode': {'my': 'အမှောင်ရောင်', 'th': 'โหมดมืด'}, 'Deposit Slip Display': {'my': 'ငွေသွင်း Slip ပြသမှု', 'th': 'การแสดงสลิปฝากเงิน'}, 'Allow deposit slip images to be displayed in your deposit history.': {'my': 'Deposit History တွင် ငွေသွင်း Slip ပုံများကို ပြသခွင့်ပြုရန်။', 'th': 'อนุญาตให้แสดงรูปสลิปในประวัติการฝากเงิน'}, 'Enabled': {'my': 'ဖွင့်ထားသည်', 'th': 'เปิดใช้งาน'}, 'Disabled': {'my': 'ပိတ်ထားသည်', 'th': 'ปิดใช้งาน'}, 'View Deposit History': {'my': 'ငွေသွင်းမှတ်တမ်း ကြည့်ရန်', 'th': 'ดูประวัติการฝากเงิน'}, 'Save Settings': {'my': 'ဆက်တင်များ သိမ်းဆည်းရန်', 'th': 'บันทึกการตั้งค่า'}, 'ACCOUNT': {'my': 'အကောင့်', 'th': 'บัญชี'}, 'Wallet Deposit': {'my': 'Wallet ငွေသွင်းခြင်း', 'th': 'ฝากเงินเข้ากระเป๋า'}, 'YOUR CURRENT BALANCE': {'my': 'လက်ရှိလက်ကျန်ငွေ', 'th': 'ยอดเงินคงเหลือปัจจุบัน'}, 'Payment Information': {'my': 'ငွေပေးချေမှု အချက်အလက်', 'th': 'ข้อมูลการชำระเงิน'}, 'PAYMENT METHOD': {'my': 'ငွေပေးချေမှုနည်းလမ်း', 'th': 'วิธีการชำระเงิน'}, 'Select a payment method to view payment instructions.': {'my': 'ငွေပေးချေမှု လမ်းညွှန်ချက်များကြည့်ရန် နည်းလမ်းတစ်ခုရွေးပါ။', 'th': 'เลือกวิธีการชำระเงินเพื่อดูคำแนะนำ'}, 'Submit Deposit Request': {'my': 'ငွေသွင်းတောင်းဆိုမှု တင်သွင်းရန်', 'th': 'ส่งคำขอฝากเงิน'}, 'DEPOSIT AMOUNT': {'my': 'ငွေသွင်းမည့်ပမာဏ', 'th': 'จำนวนเงินฝาก'}, 'TRANSACTION ID / REFERENCE': {'my': 'ငွေလွှဲ ID / ကိုးကားနံပါတ်', 'th': 'รหัสธุรกรรม / หมายเลขอ้างอิง'}, 'NOTE (OPTIONAL)': {'my': 'မှတ်ချက် (မဖြစ်မနေမဟုတ်)', 'th': 'หมายเหตุ (ไม่บังคับ)'}, 'PAYMENT SCREENSHOT': {'my': 'ငွေပေးချေမှု Screenshot', 'th': 'ภาพหน้าจอการชำระเงิน'}, 'Deposit History': {'my': 'ငွေသွင်းမှတ်တမ်း', 'th': 'ประวัติการฝากเงิน'}, 'Track the status of your deposit requests.': {'my': 'သင့်ငွေသွင်းတောင်းဆိုမှုများ၏ အခြေအနေကို စစ်ဆေးရန်။', 'th': 'ติดตามสถานะคำขอฝากเงินของคุณ'}, 'Welcome Back': {'my': 'ပြန်လည်ကြိုဆိုပါသည်', 'th': 'ยินดีต้อนรับกลับ'}, 'Welcome Back!': {'my': 'ပြန်လည်ကြိုဆိုပါသည်။', 'th': 'ยินดีต้อนรับกลับ!'}, 'Your Digital Wallet': {'my': 'သင့် Digital Wallet', 'th': 'กระเป๋าเงินดิจิทัลของคุณ'}, 'Your Money, Your World.': {'my': 'သင့်ငွေ၊ သင့်ကမ္ဘာ။', 'th': 'เงินของคุณ โลกของคุณ'}, 'Login to access your MYZEN MONEY wallet.': {'my': 'သင့် MYZEN MONEY Wallet သို့ ဝင်ရောက်ရန် Login ဝင်ပါ။', 'th': 'เข้าสู่ระบบเพื่อใช้กระเป๋าเงิน MYZEN MONEY'}, 'Password': {'my': 'စကားဝှက်', 'th': 'รหัสผ่าน'}, 'SHOW': {'my': 'ပြရန်', 'th': 'แสดง'}, 'Login to My Wallet →': {'my': 'ကျွန်ုပ်၏ Wallet သို့ ဝင်ရန် →', 'th': 'เข้าสู่กระเป๋าเงิน →'}, 'Resend Verification Email': {'my': 'အတည်ပြု Email ပြန်ပို့ရန်', 'th': 'ส่งอีเมลยืนยันอีกครั้ง'}, "Don't have an account?": {'my': 'အကောင့်မရှိသေးပါသလား။', 'th': 'ยังไม่มีบัญชีใช่ไหม?'}, 'Create Account': {'my': 'အကောင့်ဖွင့်ရန်', 'th': 'สร้างบัญชี'}, 'Create Account →': {'my': 'အကောင့်ဖွင့်ရန် →', 'th': 'สร้างบัญชี →'}, 'Create Your Wallet Account': {'my': 'Wallet အကောင့်ဖွင့်ပါ', 'th': 'สร้างบัญชีกระเป๋าเงิน'}, 'Select Your Country': {'my': 'သင့်နိုင်ငံကို ရွေးချယ်ပါ', 'th': 'เลือกประเทศของคุณ'}, 'Choose Country': {'my': 'နိုင်ငံရွေးချယ်ပါ', 'th': 'เลือกประเทศ'}, 'Confirm Password': {'my': 'စကားဝှက်အတည်ပြုရန်', 'th': 'ยืนยันรหัสผ่าน'}, 'Already have an account?': {'my': 'အကောင့်ရှိပြီးသားလား။', 'th': 'มีบัญชีอยู่แล้วใช่ไหม?'}, 'Login Here': {'my': 'ဤနေရာတွင် Login ဝင်ရန်', 'th': 'เข้าสู่ระบบที่นี่'}, 'Page Not Found': {'my': 'စာမျက်နှာ မတွေ့ပါ', 'th': 'ไม่พบหน้าเว็บ'}, 'The specified file was not found on this website. Please check the URL for mistakes and try again.': {'my': 'သတ်မှတ်ထားသော ဖိုင်ကို ဤ Website တွင် မတွေ့ပါ။ URL ကို စစ်ဆေးပြီး ထပ်ကြိုးစားပါ။', 'th': 'ไม่พบไฟล์ที่ระบุบนเว็บไซต์นี้ โปรดตรวจสอบ URL แล้วลองอีกครั้ง'}};
  const KEY = "myzen_language";
  const getLang = () => { const v = localStorage.getItem(KEY) || "en"; return ["en","my","th"].includes(v) ? v : "en"; };
  const translate = (value, lang) => {
    const raw = String(value ?? ""); const trimmed = raw.trim();
    if (!trimmed || !DICT[trimmed]) return value;
    const translated = DICT[trimmed][lang] || trimmed;
    return raw.replace(trimmed, translated);
  };

  const originalTexts = new WeakMap();
  const originalAttributes = new WeakMap();

  const SKIP = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA", "CODE", "PRE"]);

  function apply(root = document) {
    const lang = getLang();
    document.documentElement.lang = lang;

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    let node;

    while ((node = walker.nextNode())) nodes.push(node);

    for (const n of nodes) {
      if (!n.parentElement || SKIP.has(n.parentElement.tagName) || n.parentElement.closest("[data-no-translate]")) continue;

      if (!originalTexts.has(n)) {
        originalTexts.set(n, n.nodeValue);
      }

      const original = originalTexts.get(n);
      const next = translate(original, lang);

      if (next !== n.nodeValue) {
        n.nodeValue = next;
      }
    }

    const attrs = ["placeholder", "title", "aria-label", "alt"];

    (root.querySelectorAll ? root.querySelectorAll("*") : []).forEach(el => {
      if (SKIP.has(el.tagName)) return;

      let saved = originalAttributes.get(el);
      if (!saved) {
        saved = new Map();
        originalAttributes.set(el, saved);
      }

      for (const attr of attrs) {
        if (!el.hasAttribute(attr)) continue;

        if (!saved.has(attr)) {
          saved.set(attr, el.getAttribute(attr));
        }

        const original = saved.get(attr);
        const next = translate(original, lang);

        if (next !== el.getAttribute(attr)) {
          el.setAttribute(attr, next);
        }
      }
    });

    const title = document.querySelector("head title");
    if (title) {
      if (!originalTexts.has(title)) {
        originalTexts.set(title, title.textContent);
      }
      const next = translate(originalTexts.get(title), lang);
      if (next !== title.textContent) title.textContent = next;
    }
  }

  window.applyMyZenLanguage = apply; window.myZenTranslate = (s) => translate(s,getLang());
  apply();
  let queued = false;
  const pendingNodes = new Set();

  const observer = new MutationObserver(records => {
    for (const record of records) {
      record.addedNodes.forEach(node => pendingNodes.add(node));
    }

    if (queued) return;
    queued = true;

    queueMicrotask(() => {
      queued = false;
      const nodes = [...pendingNodes];
      pendingNodes.clear();

      const elements = nodes.filter(node => node.nodeType === Node.ELEMENT_NODE);

      for (const node of nodes) {
        if (node.nodeType === Node.TEXT_NODE) {
          const parent = node.parentElement;
          if (!parent || SKIP.has(parent.tagName) || parent.closest("[data-no-translate]")) continue;
          const next = translate(node.nodeValue, getLang());
          if (next !== node.nodeValue) node.nodeValue = next;
        } else if (node.nodeType === Node.ELEMENT_NODE) {
          let parent = node.parentElement;
          let nested = false;

          while (parent) {
            if (elements.includes(parent)) {
              nested = true;
              break;
            }
            parent = parent.parentElement;
          }

          if (!nested) apply(node);
        }
      }
    });
  });

  if (document.documentElement) {
    observer.observe(document.documentElement, {
      subtree: true,
      childList: true
    });
  }
  window.addEventListener("storage", e=>{ if(e.key===KEY) apply(); });
  window.addEventListener("myzen-language-change",()=>apply());
})();


