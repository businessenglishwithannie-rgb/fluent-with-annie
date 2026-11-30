/**
 * FLUENT WITH ANNIE – BACKEND (Google Apps Script)
 * ------------------------------------------------
 * Chạy miễn phí trên tài khoản Google của Annie, gắn với 1 file Google Sheet.
 * Google Sheet chính là cơ sở dữ liệu khách hàng (CRM).
 *
 * Việc file này làm:
 *  - Nhận đăng ký học thử từ website, kiểm tra dữ liệu, chống spam, chống trùng số điện thoại
 *  - Tạo mã Lead ID, lưu vào tab "Leads", lưu nguồn khách và tham số UTM
 *  - Gửi email báo Annie và email xác nhận cho học viên
 *  - Cấp dữ liệu cho trang /admin (có đăng nhập), cập nhật trạng thái, ghi chú
 *  - Tạo lịch học thử trên Google Calendar + Google Meet SAU KHI Annie duyệt và kiểm tra lịch trống
 *  - Gửi sự kiện Lead / Schedule sang Meta Conversions API (nếu đã cấu hình)
 *
 * Hướng dẫn cài đặt: xem README.md, mục "Cài backend".
 */

const CONFIG = {
  SHEET_LEADS: 'Leads',
  SHEET_LOG: 'Nhật ký',
  TZ: 'Asia/Ho_Chi_Minh',
  BRAND: 'Fluent with Annie',
  DEFAULT_NOTIFY_EMAIL: 'businessenglishwithannie@gmail.com',
  STATUSES: ['NEW', 'CONTACTED', 'TRIAL_BOOKED', 'TRIAL_COMPLETED', 'PAID', 'FOLLOW_UP', 'NOT_INTERESTED'],
  GRAPH_VERSION: 'v23.0',
  SESSION_SECONDS: 6 * 60 * 60, // phiên đăng nhập admin: 6 giờ (tối đa của CacheService)
  MIN_FILL_MS: 2500, // điền form nhanh hơn mức này coi là bot
  MAX_LEADS_PER_MINUTE: 30, // giới hạn toàn hệ thống
  SAME_PHONE_COOLDOWN_S: 60, // cùng 1 số gửi lại trong 60 giây thì bỏ qua
  MAX_LOGIN_FAILS: 8, // sai mật khẩu quá 8 lần trong 15 phút thì khóa tạm
};

// Thứ tự cột trong tab Leads. Có thể thêm cột mới ở cuối; đừng đổi tên cột có sẵn.
const COLUMNS = [
  ['leadId', 'Lead ID'],
  ['createdAt', 'Thời gian đăng ký'],
  ['status', 'Trạng thái'],
  ['name', 'Họ và tên'],
  ['phone', 'Số điện thoại'],
  ['email', 'Email'],
  ['job', 'Nghề nghiệp/Chức vụ'],
  ['level', 'Trình độ'],
  ['goal', 'Mục tiêu'],
  ['challenge', 'Khó khăn hiện tại'],
  ['timeSlots', 'Khung giờ mong muốn'],
  ['consent', 'Đồng ý liên hệ'],
  ['notes', 'Ghi chú tư vấn'],
  ['trialAt', 'Lịch học thử'],
  ['meetLink', 'Link Google Meet'],
  ['calendarEventId', 'Calendar Event ID'],
  ['source', 'Nguồn'],
  ['firstSource', 'Nguồn lần đầu'],
  ['utm_source', 'utm_source'],
  ['utm_medium', 'utm_medium'],
  ['utm_campaign', 'utm_campaign'],
  ['utm_content', 'utm_content'],
  ['utm_term', 'utm_term'],
  ['fbclid', 'fbclid'],
  ['gclid', 'gclid'],
  ['ttclid', 'ttclid'],
  ['referrer', 'Referrer'],
  ['landingPage', 'Trang đích'],
  ['fbp', 'fbp'],
  ['fbc', 'fbc'],
  ['submissions', 'Số lần đăng ký'],
  ['updatedAt', 'Cập nhật lúc'],
  ['history', 'Lịch sử'],
];

// Các trường Annie được sửa từ trang /admin
const EDITABLE = ['name', 'email', 'job', 'level', 'goal', 'challenge', 'timeSlots', 'status'];

/* ============================== WEB APP ============================== */

function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) || '';
  if (action === 'config') {
    return json_({
      ok: true,
      config: {
        zaloPhone: prop_('ZALO_PHONE'),
        messengerUrl: prop_('MESSENGER_URL'),
      },
    });
  }
  return json_({ ok: true, service: CONFIG.BRAND + ' API' });
}

function doPost(e) {
  let body;
  try {
    body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return json_({ ok: false, error: 'bad_request', message: 'Dữ liệu gửi lên không hợp lệ.' });
  }
  try {
    const action = String(body.action || '');
    if (action === 'submitLead') return json_(submitLead_(body));
    if (action === 'adminLogin') return json_(adminLogin_(body));

    // Mọi thao tác dưới đây cần đăng nhập
    requireAdmin_(body);
    switch (action) {
      case 'adminLogout':
        CacheService.getScriptCache().remove('adm:' + body.token);
        return json_({ ok: true });
      case 'adminList':
        return json_({ ok: true, leads: listLeads_(), statuses: CONFIG.STATUSES, sheetUrl: sheetUrl_() });
      case 'adminUpdate':
        return json_(adminUpdate_(body));
      case 'adminSchedule':
        return json_(adminSchedule_(body));
      case 'adminCancelTrial':
        return json_(adminCancelTrial_(body));
      case 'adminSettingsGet':
        return json_({ ok: true, settings: getSettings_() });
      case 'adminSettingsSet':
        return json_(setSettings_(body.settings || {}));
      case 'adminChangePassword':
        return json_(changePassword_(body));
      default:
        return json_({ ok: false, error: 'unknown_action', message: 'Thao tác không hợp lệ.' });
    }
  } catch (err) {
    if (err && err.appError) return json_({ ok: false, error: err.code, message: err.message, data: err.data || null });
    logError_('doPost', err);
    return json_({ ok: false, error: 'server_error', message: 'Máy chủ gặp lỗi. Bạn thử lại sau ít phút.' });
  }
}

/* ============================== ĐĂNG KÝ HỌC THỬ ============================== */

function submitLead_(body) {
  // Bẫy spam: ô ẩn có dữ liệu, hoặc điền form quá nhanh → giả vờ thành công, không lưu
  if (body.website || Number(body.elapsedMs || 0) < CONFIG.MIN_FILL_MS) {
    return { ok: true, isNew: false };
  }

  const raw = body.lead || {};
  const meta = body.meta || {};
  const lead = {
    name: clean_(raw.name, 80),
    phone: normalizePhone_(raw.phone),
    email: clean_(raw.email, 120).toLowerCase(),
    job: clean_(raw.job, 120),
    level: clean_(raw.level, 40),
    goal: clean_(raw.goal, 60),
    challenge: clean_(raw.challenge, 1500),
    timeSlots: []
      .concat(raw.timeSlots || [], raw.timeNote ? [raw.timeNote] : [])
      .map(function (x) { return clean_(x, 200); })
      .filter(String)
      .join('; '),
    consent: raw.consent === true,
  };

  const errors = validateLead_(lead);
  if (errors.length) return { ok: false, error: 'invalid', message: errors.join(' ') };

  const cache = CacheService.getScriptCache();
  const bucket = 'rl:g:' + Math.floor(Date.now() / 60000);
  const count = Number(cache.get(bucket) || 0);
  if (count >= CONFIG.MAX_LEADS_PER_MINUTE) {
    return { ok: false, error: 'rate_limited', message: 'Hệ thống đang nhận nhiều đăng ký. Bạn thử lại sau 1 phút.' };
  }
  cache.put(bucket, String(count + 1), 120);
  if (cache.get('rl:p:' + lead.phone)) return { ok: true, isNew: false };
  cache.put('rl:p:' + lead.phone, '1', CONFIG.SAME_PHONE_COOLDOWN_S);

  const attribution = {
    source: clean_(meta.source, 120) || 'Trực tiếp',
    firstSource: clean_(meta.first_source, 120),
    utm_source: clean_(meta.utm_source, 200),
    utm_medium: clean_(meta.utm_medium, 200),
    utm_campaign: clean_(meta.utm_campaign, 200),
    utm_content: clean_(meta.utm_content, 200),
    utm_term: clean_(meta.utm_term, 200),
    fbclid: clean_(meta.fbclid, 300),
    gclid: clean_(meta.gclid, 300),
    ttclid: clean_(meta.ttclid, 300),
    referrer: clean_(meta.referrer, 300),
    landingPage: clean_(meta.landing_page, 300),
    fbp: clean_(meta.fbp, 120),
    fbc: clean_(meta.fbc, 300),
  };

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  let saved, isNew;
  try {
    const sheet = leadsSheet_();
    const existing = findLead_(sheet, function (l) { return l.phone === lead.phone; });
    const now = new Date();
    if (existing) {
      isNew = false;
      const changes = {
        submissions: Number(existing.submissions || 1) + 1,
        updatedAt: now,
        history: appendLine_(existing.history, stamp_(now) + ' Đăng ký lại từ ' + attribution.source),
        notes: appendLine_(existing.notes, stamp_(now) + ' [Hệ thống] Khách đăng ký lại qua website.'),
      };
      ['email', 'job', 'level', 'goal'].forEach(function (k) {
        if (lead[k] && !existing[k]) changes[k] = lead[k];
      });
      if (lead.challenge && String(existing.challenge || '').indexOf(lead.challenge) === -1) {
        changes.challenge = appendLine_(existing.challenge, lead.challenge);
      }
      if (lead.timeSlots) changes.timeSlots = lead.timeSlots;
      saved = updateLead_(sheet, existing, changes);
    } else {
      isNew = true;
      const record = Object.assign({}, lead, attribution, {
        leadId: nextLeadId_(now),
        createdAt: now,
        status: 'NEW',
        consent: lead.consent ? 'Có' : 'Không',
        notes: '',
        submissions: 1,
        updatedAt: now,
        history: stamp_(now) + ' Đăng ký mới từ ' + attribution.source,
      });
      appendLead_(sheet, record);
      saved = record;
    }
  } finally {
    lock.releaseLock();
  }

  // Các bước sau không làm hỏng đăng ký nếu lỗi: chỉ ghi nhật ký
  try {
    notifyAnnie_(saved, isNew, attribution);
  } catch (err) {
    logError_('notifyAnnie', err);
  }
  try {
    if (saved.email && prop_('SEND_STUDENT_EMAIL') !== '0') confirmStudent_(saved);
  } catch (err) {
    logError_('confirmStudent', err);
  }
  if (isNew) {
    try {
      sendMetaEvent_('Lead', saved, {
        eventId: clean_(meta.eventId, 100),
        pageUrl: clean_(meta.pageUrl, 500),
        userAgent: clean_(meta.userAgent, 400),
        fbp: attribution.fbp,
        fbc: attribution.fbc,
        actionSource: 'website',
      });
    } catch (err) {
      logError_('metaLead', err);
    }
  }
  return { ok: true, isNew: isNew, leadId: isNew ? saved.leadId : undefined };
}

function validateLead_(l) {
  const errs = [];
  if (l.name.length < 2) errs.push('Thiếu họ và tên.');
  if (!l.phone) errs.push('Số điện thoại chưa đúng.');
  if (l.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(l.email)) errs.push('Email chưa đúng định dạng.');
  if (!l.consent) errs.push('Cần đồng ý để Annie liên hệ tư vấn.');
  return errs;
}

/* ============================== ADMIN ============================== */

function adminLogin_(body) {
  const cache = CacheService.getScriptCache();
  const failKey = 'rl:login:' + Math.floor(Date.now() / (15 * 60000));
  const fails = Number(cache.get(failKey) || 0);
  if (fails >= CONFIG.MAX_LOGIN_FAILS) {
    return { ok: false, error: 'locked', message: 'Sai mật khẩu quá nhiều lần. Thử lại sau 15 phút.' };
  }
  const hash = prop_('ADMIN_PASSWORD_HASH');
  if (!hash) {
    return { ok: false, error: 'no_password', message: 'Chưa đặt mật khẩu admin. Mở Google Sheet > menu Fluent with Annie > Đặt mật khẩu admin.' };
  }
  const given = sha256_(prop_('ADMIN_PASSWORD_SALT') + String(body.password || ''));
  if (given !== hash) {
    cache.put(failKey, String(fails + 1), 15 * 60);
    Utilities.sleep(600);
    return { ok: false, error: 'wrong_password', message: 'Mật khẩu không đúng.' };
  }
  const token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  cache.put('adm:' + token, '1', CONFIG.SESSION_SECONDS);
  return { ok: true, token: token, expiresIn: CONFIG.SESSION_SECONDS };
}

function requireAdmin_(body) {
  const token = String(body.token || '');
  if (!token || !CacheService.getScriptCache().get('adm:' + token)) {
    throw appError_('unauthorized', 'Phiên đăng nhập đã hết hạn. Bạn đăng nhập lại nhé.');
  }
}

function changePassword_(body) {
  const current = sha256_(prop_('ADMIN_PASSWORD_SALT') + String(body.current || ''));
  if (current !== prop_('ADMIN_PASSWORD_HASH')) return { ok: false, error: 'wrong_password', message: 'Mật khẩu hiện tại không đúng.' };
  const next = String(body.next || '');
  if (next.length < 8) return { ok: false, error: 'weak_password', message: 'Mật khẩu mới cần ít nhất 8 ký tự.' };
  savePassword_(next);
  return { ok: true };
}

function savePassword_(password) {
  const salt = Utilities.getUuid();
  PropertiesService.getScriptProperties().setProperties({
    ADMIN_PASSWORD_SALT: salt,
    ADMIN_PASSWORD_HASH: sha256_(salt + password),
  });
}

function listLeads_() {
  const sheet = leadsSheet_();
  return readLeads_(sheet).map(publicLead_).reverse(); // mới nhất trước
}

function adminUpdate_(body) {
  const id = String(body.leadId || '');
  const changesIn = body.changes || {};
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sheet = leadsSheet_();
    const lead = findLead_(sheet, function (l) { return l.leadId === id; });
    if (!lead) throw appError_('not_found', 'Không tìm thấy khách hàng ' + id + '.');
    const now = new Date();
    const changes = { updatedAt: now };
    const log = [];
    EDITABLE.forEach(function (k) {
      if (changesIn[k] === undefined) return;
      let v = k === 'challenge' ? clean_(changesIn[k], 1500) : clean_(changesIn[k], 200);
      if (k === 'email') v = v.toLowerCase();
      if (k === 'status' && CONFIG.STATUSES.indexOf(v) === -1) throw appError_('invalid', 'Trạng thái không hợp lệ.');
      if (String(lead[k] || '') !== v) {
        changes[k] = v;
        log.push(k === 'status' ? 'Trạng thái ' + (lead.status || '?') + ' → ' + v : 'Sửa ' + k);
      }
    });
    if (changesIn.phone !== undefined) {
      const p = normalizePhone_(changesIn.phone);
      if (!p) throw appError_('invalid', 'Số điện thoại không hợp lệ.');
      if (p !== lead.phone) {
        changes.phone = p;
        log.push('Sửa số điện thoại');
      }
    }
    if (body.note) {
      changes.notes = appendLine_(lead.notes, stamp_(now) + ' ' + clean_(body.note, 1000));
      log.push('Thêm ghi chú');
    }
    if (log.length) changes.history = appendLine_(lead.history, stamp_(now) + ' ' + log.join(', '));
    const saved = updateLead_(sheet, lead, changes);
    return { ok: true, lead: publicLead_(saved) };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Tạo lịch học thử. Chỉ gọi từ /admin khi Annie đã duyệt.
 * Kiểm tra lịch Google Calendar của Annie có trống không trước khi tạo.
 */
function adminSchedule_(body) {
  const id = String(body.leadId || '');
  const start = parseLocal_(String(body.start || ''));
  if (!start) throw appError_('invalid', 'Thời gian học thử không hợp lệ.');
  if (start.getTime() < Date.now() + 5 * 60000) throw appError_('invalid', 'Thời gian học thử phải ở tương lai.');
  const duration = Math.min(Math.max(Number(body.duration || 60), 15), 180);
  const end = new Date(start.getTime() + duration * 60000);

  const sheet = leadsSheet_();
  const lead = findLead_(sheet, function (l) { return l.leadId === id; });
  if (!lead) throw appError_('not_found', 'Không tìm thấy khách hàng ' + id + '.');

  // 1. Kiểm tra lịch trống
  const cal = CalendarApp.getDefaultCalendar();
  const ownId = stripCalId_(lead.calendarEventId);
  const conflicts = cal.getEvents(start, end).filter(function (ev) {
    if (ev.isAllDayEvent()) return false;
    if (ownId && stripCalId_(ev.getId()) === ownId) return false;
    try {
      if (ev.getMyStatus() === CalendarApp.GuestStatus.NO) return false;
    } catch (e) {}
    return true;
  });
  if (conflicts.length && !body.force) {
    return {
      ok: false,
      error: 'conflict',
      message: 'Khung giờ này trùng lịch khác của Annie.',
      data: {
        conflicts: conflicts.map(function (ev) {
          return { title: ev.getTitle(), start: fmt_(ev.getStartTime()), end: fmt_(ev.getEndTime(), 'HH:mm') };
        }),
      },
    };
  }

  // 2. Đổi lịch: xóa sự kiện cũ nếu có
  if (lead.calendarEventId) deleteCalendarEvent_(lead.calendarEventId);

  // 3. Tạo sự kiện + Google Meet
  const notify = body.notifyStudent !== false;
  const summary = 'Học thử 1-1: ' + lead.name + ' (' + CONFIG.BRAND + ')';
  const description = [
    'Lead ID: ' + lead.leadId,
    'Học viên: ' + lead.name + ' | ' + lead.phone + (lead.email ? ' | ' + lead.email : ''),
    lead.job ? 'Công việc: ' + lead.job : '',
    lead.level ? 'Trình độ: ' + lead.level : '',
    lead.goal ? 'Mục tiêu: ' + lead.goal : '',
    lead.challenge ? 'Khó khăn: ' + lead.challenge : '',
    'Nội dung: kiểm tra đầu vào + buổi học thử miễn phí.',
  ].filter(String).join('\n');

  let eventId = '';
  let meetLink = '';
  if (typeof Calendar !== 'undefined') {
    const ev = Calendar.Events.insert(
      {
        summary: summary,
        description: description,
        start: { dateTime: start.toISOString(), timeZone: CONFIG.TZ },
        end: { dateTime: end.toISOString(), timeZone: CONFIG.TZ },
        attendees: lead.email ? [{ email: lead.email, displayName: lead.name }] : [],
        conferenceData: { createRequest: { requestId: Utilities.getUuid(), conferenceSolutionKey: { type: 'hangoutsMeet' } } },
        reminders: { useDefault: true },
      },
      'primary',
      { conferenceDataVersion: 1, sendUpdates: notify && lead.email ? 'all' : 'none' }
    );
    eventId = ev.id;
    meetLink = ev.hangoutLink || '';
    if (!meetLink && ev.conferenceData && ev.conferenceData.entryPoints) {
      const video = ev.conferenceData.entryPoints.filter(function (p) { return p.entryPointType === 'video'; })[0];
      meetLink = video ? video.uri : '';
    }
  } else {
    const ev = cal.createEvent(summary, start, end, {
      description: description,
      guests: lead.email || '',
      sendInvites: notify && !!lead.email,
    });
    eventId = ev.getId();
  }

  // 4. Cập nhật khách hàng
  const now = new Date();
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  let saved;
  try {
    const fresh = findLead_(sheet, function (l) { return l.leadId === id; });
    saved = updateLead_(sheet, fresh, {
      status: 'TRIAL_BOOKED',
      trialAt: start,
      meetLink: meetLink,
      calendarEventId: eventId,
      updatedAt: now,
      history: appendLine_(fresh.history, stamp_(now) + ' Xác nhận lịch học thử ' + fmt_(start) + (conflicts.length ? ' (Annie chọn tạo dù trùng lịch)' : '')),
    });
  } finally {
    lock.releaseLock();
  }

  // 5. Báo học viên + Conversions API
  let emailed = false;
  if (notify && saved.email) {
    try {
      scheduleEmail_(saved, start, duration, meetLink);
      emailed = true;
    } catch (err) {
      logError_('scheduleEmail', err);
    }
  }
  try {
    sendMetaEvent_('Schedule', saved, { eventId: 'schedule-' + saved.leadId + '-' + start.getTime(), actionSource: 'system_generated', fbp: saved.fbp, fbc: saved.fbc });
  } catch (err) {
    logError_('metaSchedule', err);
  }
  return { ok: true, lead: publicLead_(saved), meetLink: meetLink, emailed: emailed, meetCreated: !!meetLink };
}

function adminCancelTrial_(body) {
  const id = String(body.leadId || '');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sheet = leadsSheet_();
    const lead = findLead_(sheet, function (l) { return l.leadId === id; });
    if (!lead) throw appError_('not_found', 'Không tìm thấy khách hàng ' + id + '.');
    if (lead.calendarEventId) deleteCalendarEvent_(lead.calendarEventId);
    const now = new Date();
    const saved = updateLead_(sheet, lead, {
      status: 'FOLLOW_UP',
      trialAt: '',
      meetLink: '',
      calendarEventId: '',
      updatedAt: now,
      history: appendLine_(lead.history, stamp_(now) + ' Hủy lịch học thử'),
    });
    return { ok: true, lead: publicLead_(saved) };
  } finally {
    lock.releaseLock();
  }
}

function getSettings_() {
  return {
    zaloPhone: prop_('ZALO_PHONE'),
    messengerUrl: prop_('MESSENGER_URL'),
    notifyEmail: prop_('NOTIFY_EMAIL') || CONFIG.DEFAULT_NOTIFY_EMAIL,
    sendStudentEmail: prop_('SEND_STUDENT_EMAIL') !== '0',
    adminUrl: prop_('ADMIN_URL'),
    metaPixelId: prop_('META_PIXEL_ID'),
    metaCapiTokenSet: !!prop_('META_CAPI_TOKEN'),
    metaTestEventCode: prop_('META_TEST_EVENT_CODE'),
    mailQuotaLeft: MailApp.getRemainingDailyQuota(),
    calendarMeet: typeof Calendar !== 'undefined',
  };
}

function setSettings_(s) {
  const props = PropertiesService.getScriptProperties();
  const out = {};
  if (s.zaloPhone !== undefined) {
    const z = String(s.zaloPhone).replace(/\D/g, '');
    if (z && !/^0\d{9,10}$/.test(z) && !/^84\d{9,10}$/.test(z)) throw appError_('invalid', 'Số Zalo không hợp lệ.');
    out.ZALO_PHONE = z;
  }
  if (s.messengerUrl !== undefined) {
    const m = clean_(s.messengerUrl, 200);
    if (m && !/^https:\/\/(m\.me|www\.messenger\.com|messenger\.com)\//.test(m)) throw appError_('invalid', 'Link Messenger phải bắt đầu bằng https://m.me/');
    out.MESSENGER_URL = m;
  }
  if (s.notifyEmail !== undefined) {
    const n = clean_(s.notifyEmail, 120);
    if (n && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(n)) throw appError_('invalid', 'Email nhận thông báo không hợp lệ.');
    out.NOTIFY_EMAIL = n;
  }
  if (s.sendStudentEmail !== undefined) out.SEND_STUDENT_EMAIL = s.sendStudentEmail ? '1' : '0';
  if (s.adminUrl !== undefined) out.ADMIN_URL = clean_(s.adminUrl, 300);
  if (s.metaPixelId !== undefined) out.META_PIXEL_ID = String(s.metaPixelId).replace(/\D/g, '');
  if (s.metaTestEventCode !== undefined) out.META_TEST_EVENT_CODE = clean_(s.metaTestEventCode, 40);
  if (s.metaCapiToken) out.META_CAPI_TOKEN = String(s.metaCapiToken).trim();
  if (s.clearMetaCapiToken) props.deleteProperty('META_CAPI_TOKEN');
  props.setProperties(out);
  return { ok: true, settings: getSettings_() };
}

/* ============================== GOOGLE SHEET ============================== */

function leadsSheet_() {
  const ss = spreadsheet_();
  let sheet = ss.getSheetByName(CONFIG.SHEET_LEADS);
  if (!sheet) sheet = ss.insertSheet(CONFIG.SHEET_LEADS, 0);
  ensureHeaders_(sheet);
  return sheet;
}

function spreadsheet_() {
  const id = prop_('SPREADSHEET_ID');
  return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
}

function sheetUrl_() {
  try {
    return spreadsheet_().getUrl();
  } catch (e) {
    return '';
  }
}

function ensureHeaders_(sheet) {
  const lastCol = Math.max(sheet.getLastColumn(), 1);
  const header = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
  const missing = COLUMNS.map(function (c) { return c[1]; }).filter(function (label) { return header.indexOf(label) === -1; });
  if (!missing.length) return;
  const startCol = header.filter(String).length ? sheet.getLastColumn() + 1 : 1;
  sheet.getRange(1, startCol, 1, missing.length).setValues([missing]).setFontWeight('bold');
  sheet.setFrozenRows(1);
}

function headerIndex_(sheet) {
  const header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
  const idx = {};
  COLUMNS.forEach(function (c) { idx[c[0]] = header.indexOf(c[1]); });
  return { idx: idx, width: header.length };
}

function readLeads_(sheet) {
  const last = sheet.getLastRow();
  if (last < 2) return [];
  const h = headerIndex_(sheet);
  const values = sheet.getRange(2, 1, last - 1, h.width).getValues();
  return values
    .map(function (row, i) {
      const o = { _row: i + 2 };
      COLUMNS.forEach(function (c) {
        const j = h.idx[c[0]];
        o[c[0]] = j >= 0 ? row[j] : '';
      });
      o.phone = String(o.phone || '').replace(/^'/, '');
      if (o.phone && /^\d{9,10}$/.test(o.phone) && o.phone[0] !== '0') o.phone = '0' + o.phone; // Sheet làm mất số 0 đầu
      return o;
    })
    .filter(function (o) { return o.leadId; });
}

function findLead_(sheet, predicate) {
  const all = readLeads_(sheet);
  for (let i = all.length - 1; i >= 0; i--) if (predicate(all[i])) return all[i];
  return null;
}

/** Giá trị ghi vào ô: giữ số 0 đầu của SĐT và chặn chèn công thức (=, +, -, @) vào Sheet. */
function toCell_(key, v) {
  if (v === undefined || v === null) return '';
  if (v instanceof Date || typeof v === 'number') return v;
  const s = String(v);
  if (key === 'phone' || /^[=+\-@]/.test(s)) return "'" + s;
  return s;
}

function appendLead_(sheet, record) {
  const h = headerIndex_(sheet);
  const row = new Array(h.width).fill('');
  COLUMNS.forEach(function (c) {
    const j = h.idx[c[0]];
    if (j >= 0) row[j] = toCell_(c[0], record[c[0]]);
  });
  sheet.appendRow(row);
}

function updateLead_(sheet, lead, changes) {
  const h = headerIndex_(sheet);
  Object.keys(changes).forEach(function (k) {
    const j = h.idx[k];
    if (j >= 0) sheet.getRange(lead._row, j + 1).setValue(toCell_(k, changes[k]));
  });
  return Object.assign({}, lead, changes);
}

function publicLead_(l) {
  const o = {};
  COLUMNS.forEach(function (c) {
    const v = l[c[0]];
    o[c[0]] = v instanceof Date ? Utilities.formatDate(v, CONFIG.TZ, "yyyy-MM-dd'T'HH:mm:ss") : v === undefined || v === null ? '' : String(v);
  });
  return o;
}

function nextLeadId_(now) {
  const props = PropertiesService.getScriptProperties();
  const seq = Number(props.getProperty('LEAD_SEQ') || 0) + 1;
  props.setProperty('LEAD_SEQ', String(seq));
  return 'FWA-' + Utilities.formatDate(now, CONFIG.TZ, 'yyMMdd') + '-' + ('000' + seq).slice(-4);
}

/* ============================== EMAIL ============================== */

function notifyAnnie_(lead, isNew, attribution) {
  const to = prop_('NOTIFY_EMAIL') || CONFIG.DEFAULT_NOTIFY_EMAIL;
  if (MailApp.getRemainingDailyQuota() < 1) return;
  const subject = (isNew ? '[Lead mới] ' : '[Đăng ký lại] ') + lead.name + ' – ' + lead.phone + ' – ' + (attribution.source || 'Trực tiếp');
  const rows = [
    ['Lead ID', lead.leadId],
    ['Họ tên', lead.name],
    ['Số điện thoại/Zalo', lead.phone],
    ['Email', lead.email],
    ['Nghề nghiệp', lead.job],
    ['Trình độ', lead.level],
    ['Mục tiêu', lead.goal],
    ['Khó khăn', lead.challenge],
    ['Khung giờ học thử', lead.timeSlots],
    ['Nguồn', attribution.source],
    ['Chiến dịch', [attribution.utm_campaign, attribution.utm_content].filter(String).join(' / ')],
    ['Số lần đăng ký', lead.submissions],
  ].filter(function (r) { return r[1] !== '' && r[1] !== undefined; });
  const adminUrl = prop_('ADMIN_URL');
  const html =
    '<div style="font-family:Arial,sans-serif;font-size:14px;color:#202020">' +
    '<p>' + (isNew ? 'Có đăng ký học thử mới.' : 'Một khách cũ vừa đăng ký lại.') + ' Lịch chưa được xác nhận, Annie liên hệ khách để chốt giờ.</p>' +
    '<table cellpadding="6" style="border-collapse:collapse">' +
    rows.map(function (r) {
      return '<tr><td style="color:#5e5254;border-bottom:1px solid #efd9d6">' + esc_(r[0]) + '</td><td style="border-bottom:1px solid #efd9d6;white-space:pre-line"><b>' + esc_(r[1]) + '</b></td></tr>';
    }).join('') +
    '</table>' +
    '<p style="margin-top:16px">' +
    (adminUrl ? '<a href="' + esc_(adminUrl) + '" style="color:#9F1239">Mở trang quản trị</a> · ' : '') +
    '<a href="' + esc_(sheetUrl_()) + '" style="color:#9F1239">Mở Google Sheet</a></p></div>';
  MailApp.sendEmail({ to: to, subject: subject, htmlBody: html, name: CONFIG.BRAND, replyTo: lead.email || undefined });
}

function confirmStudent_(lead) {
  if (MailApp.getRemainingDailyQuota() < 1) return;
  const contact = contactLine_();
  const html = emailShell_(
    'Chào ' + esc_(lead.name) + ',',
    '<p>Annie đã nhận đăng ký học thử của bạn. Cảm ơn bạn đã quan tâm đến Business English Coaching 1-1.</p>' +
      '<p>Annie sẽ liên hệ qua số <b>' + esc_(lead.phone) + '</b> để xác nhận lịch kiểm tra đầu vào và buổi học thử phù hợp. ' +
      'Lịch học chỉ được chốt sau khi Annie xác nhận trực tiếp với bạn.</p>' +
      '<p>Để buổi học thử hữu ích nhất, bạn có thể chuẩn bị trước một tình huống tiếng Anh bạn hay gặp trong công việc.</p>' +
      contact
  );
  MailApp.sendEmail({
    to: lead.email,
    subject: CONFIG.BRAND + ' đã nhận đăng ký học thử của bạn',
    htmlBody: html,
    name: 'Coach Annie – ' + CONFIG.BRAND,
    replyTo: prop_('NOTIFY_EMAIL') || CONFIG.DEFAULT_NOTIFY_EMAIL,
  });
}

function scheduleEmail_(lead, start, duration, meetLink) {
  if (MailApp.getRemainingDailyQuota() < 1) return;
  const when = Utilities.formatDate(start, CONFIG.TZ, "HH:mm 'ngày' dd/MM/yyyy");
  const html = emailShell_(
    'Chào ' + esc_(lead.name) + ',',
    '<p>Annie xác nhận lịch kiểm tra đầu vào và học thử 1-1 của bạn:</p>' +
      '<p style="font-size:18px"><b>' + when + '</b> (giờ Việt Nam), khoảng ' + duration + ' phút.</p>' +
      (meetLink
        ? '<p>Link Google Meet: <a href="' + esc_(meetLink) + '" style="color:#9F1239">' + esc_(meetLink) + '</a></p>'
        : '<p>Annie sẽ gửi link Google Meet trước giờ học.</p>') +
      '<p>Bạn nên dùng máy tính hoặc điện thoại có tai nghe, ở nơi yên tĩnh. Nếu cần đổi giờ, bạn chỉ cần trả lời email này.</p>' +
      contactLine_()
  );
  MailApp.sendEmail({
    to: lead.email,
    subject: 'Xác nhận lịch học thử ' + when + ' – ' + CONFIG.BRAND,
    htmlBody: html,
    name: 'Coach Annie – ' + CONFIG.BRAND,
    replyTo: prop_('NOTIFY_EMAIL') || CONFIG.DEFAULT_NOTIFY_EMAIL,
  });
}

function emailShell_(greeting, bodyHtml) {
  return (
    '<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#202020;max-width:560px">' +
    '<p style="font-size:18px;font-weight:bold;color:#9F1239;margin:0 0 16px">Fluent with Annie</p>' +
    '<p>' + greeting + '</p>' + bodyHtml +
    '<p style="margin-top:24px">Coach Annie<br><span style="color:#5e5254">Business English Coaching 1-1</span></p></div>'
  );
}

function contactLine_() {
  const parts = [];
  const zalo = prop_('ZALO_PHONE');
  const msg = prop_('MESSENGER_URL');
  if (zalo) parts.push('Zalo <a href="https://zalo.me/' + esc_(zalo) + '" style="color:#9F1239">' + esc_(zalo) + '</a>');
  if (msg) parts.push('<a href="' + esc_(msg) + '" style="color:#9F1239">Messenger</a>');
  return parts.length ? '<p>Cần hỏi nhanh? Nhắn Annie qua ' + parts.join(' hoặc ') + '.</p>' : '';
}

/* ============================== META CONVERSIONS API ============================== */

function sendMetaEvent_(name, lead, opts) {
  const pixel = prop_('META_PIXEL_ID');
  const token = prop_('META_CAPI_TOKEN');
  if (!pixel || !token) return { skipped: true };
  const ud = { country: [sha256_('vn')], external_id: [sha256_(lead.leadId)] };
  if (lead.phone) ud.ph = [sha256_('84' + String(lead.phone).replace(/^0/, ''))];
  if (lead.email) ud.em = [sha256_(String(lead.email).trim().toLowerCase())];
  if (opts.fbp) ud.fbp = opts.fbp;
  if (opts.fbc) ud.fbc = opts.fbc;
  if (opts.userAgent) ud.client_user_agent = opts.userAgent;
  const event = {
    event_name: name,
    event_time: Math.floor(Date.now() / 1000),
    event_id: opts.eventId || name + '-' + lead.leadId,
    action_source: opts.actionSource || 'website',
    user_data: ud,
    custom_data: { content_name: name === 'Lead' ? 'dang-ky-hoc-thu' : 'lich-hoc-thu', currency: 'VND', value: 0 },
  };
  if (opts.pageUrl) event.event_source_url = opts.pageUrl;
  const payload = { data: [event] };
  const test = prop_('META_TEST_EVENT_CODE');
  if (test) payload.test_event_code = test;
  const version = prop_('META_GRAPH_VERSION') || CONFIG.GRAPH_VERSION;
  const res = UrlFetchApp.fetch('https://graph.facebook.com/' + version + '/' + pixel + '/events?access_token=' + encodeURIComponent(token), {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify(payload),
    muteHttpExceptions: true,
  });
  if (res.getResponseCode() >= 300) logError_('meta:' + name, new Error(res.getContentText().slice(0, 500)));
  return { status: res.getResponseCode() };
}

/* ============================== LỊCH ============================== */

function deleteCalendarEvent_(id) {
  try {
    if (typeof Calendar !== 'undefined') {
      Calendar.Events.remove('primary', stripCalId_(id), { sendUpdates: 'all' });
      return;
    }
  } catch (e) {
    /* thử cách khác bên dưới */
  }
  try {
    const cal = CalendarApp.getDefaultCalendar();
    const ev = cal.getEventById(id) || cal.getEventById(stripCalId_(id) + '@google.com');
    if (ev) ev.deleteEvent();
  } catch (e) {
    logError_('deleteCalendarEvent', e);
  }
}

function stripCalId_(id) {
  return String(id || '').replace(/@google\.com$/, '');
}

/** "2026-12-03T20:30" (giờ Việt Nam) → Date */
function parseLocal_(s) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s)) return null;
  try {
    return Utilities.parseDate(s, CONFIG.TZ, "yyyy-MM-dd'T'HH:mm");
  } catch (e) {
    return null;
  }
}

/* ============================== TIỆN ÍCH ============================== */

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function prop_(k) {
  return PropertiesService.getScriptProperties().getProperty(k) || '';
}

function appError_(code, message, data) {
  return { appError: true, code: code, message: message, data: data };
}

/** Làm sạch chuỗi: bỏ ký tự điều khiển, cắt độ dài. */
function clean_(v, max) {
  return String(v === undefined || v === null ? '' : v)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, max || 200);
}

/** Chuẩn hóa số điện thoại VN về 0xxxxxxxxx; trả "" nếu không hợp lệ. */
function normalizePhone_(input) {
  let d = String(input || '').replace(/[^\d+]/g, '');
  if (d.indexOf('+84') === 0) d = '0' + d.slice(3);
  else if (d.indexOf('84') === 0 && d.length >= 11) d = '0' + d.slice(2);
  d = d.replace(/\D/g, '');
  return /^0\d{9,10}$/.test(d) ? d : '';
}

function sha256_(s) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s), Utilities.Charset.UTF_8);
  return bytes.map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
}

function stamp_(d) {
  return '[' + Utilities.formatDate(d, CONFIG.TZ, 'dd/MM/yyyy HH:mm') + ']';
}

function fmt_(d, pattern) {
  return Utilities.formatDate(d, CONFIG.TZ, pattern || 'dd/MM/yyyy HH:mm');
}

function appendLine_(text, line) {
  return text ? String(text) + '\n' + line : line;
}

function esc_(s) {
  return String(s === undefined || s === null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function logError_(where, err) {
  try {
    console.error(where, err && err.stack ? err.stack : err);
    const ss = spreadsheet_();
    const sh = ss.getSheetByName(CONFIG.SHEET_LOG) || ss.insertSheet(CONFIG.SHEET_LOG);
    if (sh.getLastRow() === 0) sh.appendRow(['Thời gian', 'Nơi xảy ra', 'Chi tiết']);
    sh.appendRow([new Date(), where, String((err && err.message) || err).slice(0, 1000)]);
    if (sh.getLastRow() > 1000) sh.deleteRows(2, 200);
  } catch (e) {
    /* bỏ qua */
  }
}

/* ============================== MENU TRONG GOOGLE SHEET ============================== */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Fluent with Annie')
    .addItem('1. Cài đặt lần đầu', 'setup')
    .addItem('2. Đặt / đổi mật khẩu admin', 'setAdminPassword')
    .addItem('3. Gửi email thử cho Annie', 'sendTestEmail')
    .addToUi();
}

function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ss.setSpreadsheetTimeZone(CONFIG.TZ);
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('SPREADSHEET_ID')) props.setProperty('SPREADSHEET_ID', ss.getId());
  if (!props.getProperty('NOTIFY_EMAIL')) props.setProperty('NOTIFY_EMAIL', CONFIG.DEFAULT_NOTIFY_EMAIL);
  if (!props.getProperty('MESSENGER_URL')) props.setProperty('MESSENGER_URL', 'https://m.me/303961562800136');

  const sheet = leadsSheet_();
  const h = headerIndex_(sheet);
  const rows = Math.max(sheet.getMaxRows() - 1, 1);
  const statusRule = SpreadsheetApp.newDataValidation().requireValueInList(CONFIG.STATUSES, true).setAllowInvalid(false).build();
  sheet.getRange(2, h.idx.status + 1, rows, 1).setDataValidation(statusRule);
  sheet.getRange(2, h.idx.createdAt + 1, rows, 1).setNumberFormat('dd/MM/yyyy HH:mm');
  sheet.getRange(2, h.idx.updatedAt + 1, rows, 1).setNumberFormat('dd/MM/yyyy HH:mm');
  sheet.getRange(2, h.idx.trialAt + 1, rows, 1).setNumberFormat('dd/MM/yyyy HH:mm');
  sheet.getRange(2, h.idx.phone + 1, rows, 1).setNumberFormat('@');
  sheet.getRange(1, 1, 1, sheet.getLastColumn()).setBackground('#9F1239').setFontColor('#ffffff');
  sheet.setColumnWidth(h.idx.challenge + 1, 280);
  sheet.setColumnWidth(h.idx.notes + 1, 280);
  sheet.setColumnWidth(h.idx.history + 1, 280);

  const colors = { NEW: '#FCE7F3', CONTACTED: '#FEF3C7', TRIAL_BOOKED: '#DBEAFE', TRIAL_COMPLETED: '#E0E7FF', PAID: '#DCFCE7', FOLLOW_UP: '#FFEDD5', NOT_INTERESTED: '#E5E7EB' };
  const statusRange = sheet.getRange(2, h.idx.status + 1, rows, 1);
  const rules = sheet.getConditionalFormatRules().filter(function (r) {
    return !r.getRanges().some(function (rg) { return rg.getColumn() === h.idx.status + 1; });
  });
  Object.keys(colors).forEach(function (s) {
    rules.push(SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(s).setBackground(colors[s]).setRanges([statusRange]).build());
  });
  sheet.setConditionalFormatRules(rules);

  // Gọi thử các dịch vụ để Google hỏi quyền một lần
  CalendarApp.getDefaultCalendar().getName();
  MailApp.getRemainingDailyQuota();

  SpreadsheetApp.getUi().alert(
    'Đã cài đặt xong tab Leads.\n\nBước tiếp theo: menu Fluent with Annie > 2. Đặt mật khẩu admin, rồi Triển khai (Deploy) web app theo README.'
  );
}

function setAdminPassword() {
  const ui = SpreadsheetApp.getUi();
  const res = ui.prompt('Mật khẩu trang /admin', 'Nhập mật khẩu mới (ít nhất 8 ký tự):', ui.ButtonSet.OK_CANCEL);
  if (res.getSelectedButton() !== ui.Button.OK) return;
  const pw = res.getResponseText();
  if (pw.length < 8) {
    ui.alert('Mật khẩu cần ít nhất 8 ký tự. Bạn chạy lại menu này nhé.');
    return;
  }
  savePassword_(pw);
  ui.alert('Đã lưu mật khẩu admin. Mật khẩu chỉ được lưu dạng mã hóa, không ai đọc lại được.');
}

function sendTestEmail() {
  notifyAnnie_(
    { leadId: 'FWA-TEST', name: 'Khách thử', phone: '0900000000', email: '', job: 'Kiểm tra hệ thống', submissions: 1 },
    true,
    { source: 'test' }
  );
  SpreadsheetApp.getUi().alert('Đã gửi email thử tới ' + (prop_('NOTIFY_EMAIL') || CONFIG.DEFAULT_NOTIFY_EMAIL) + '.');
}
