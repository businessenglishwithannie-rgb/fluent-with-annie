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
  ['ref', 'Mã giới thiệu'],
  ['referrerName', 'Học viên giới thiệu'],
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
    if (action === 'meetAttendance') return json_(meetAttendance_(body));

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
      case 'adminCrm':
        return json_(adminCrm_());
      case 'adminStudentSave':
        return json_(adminStudentSave_(body));
      case 'adminConvertLead':
        return json_(adminConvertLead_(body));
      case 'adminSessionSave':
        return json_(adminSessionSave_(body));
      case 'adminSessionDelete':
        return json_(adminSessionDelete_(body));
      case 'adminGenerateSessions':
        return json_(adminGenerateSessions_(body));
      case 'adminPaymentSave':
        return json_(adminPaymentSave_(body));
      case 'adminPaymentDelete':
        return json_(adminPaymentDelete_(body));
      case 'adminSyncCalendar':
        return json_(adminSyncCalendar_());
      case 'adminCalendarSync':
        return json_(Object.assign({ ok: true }, calendarSync_(), { crm: adminCrm_() }));
      case 'adminSendProgress':
        return json_(adminSendProgress_(body));
      case 'adminDigest':
        return json_(adminDigest_(body));
      case 'adminImportLegacy':
        return json_(adminImportLegacy_(body));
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
    ref: String(meta.ref || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20),
  };
  if (attribution.ref) {
    const referrer = studentByRef_(attribution.ref);
    if (referrer) {
      attribution.referrerName = referrer.name;
      attribution.source = 'Học viên giới thiệu: ' + referrer.name;
    } else {
      attribution.ref = '';
    }
  }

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
      if (attribution.ref && !existing.ref) {
        changes.ref = attribution.ref;
        changes.referrerName = attribution.referrerName;
      }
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
        reminders: CALENDAR_REMINDERS,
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

/* ============================== CRM HỌC VIÊN ============================== */
/*
 * 3 tab trong Google Sheet:
 *  - "Học viên": hồ sơ, khóa học, học phí khóa, lịch học cố định
 *  - "Buổi học": từng buổi, điểm danh, nội dung, bài tập, nhận xét
 *  - "Thanh toán": từng lần đóng học phí
 * Số buổi đã học, còn lại, đã đóng, còn nợ đều được tính từ 2 tab sau, không nhập tay.
 */

const LEGACY_SPREADSHEET_ID = '1d-Vj3h0PORQwgCpg8_aRPcbGxMrUa1PQBuuldhhq8FA';
const STUDENT_STATUSES = ['ACTIVE', 'PENDING', 'PAUSED', 'COMPLETED', 'DROPPED'];
const SESSION_STATUSES = ['SCHEDULED', 'PRESENT', 'EXCUSED', 'ABSENT', 'CANCELLED'];

const TABLES = {
  students: {
    sheet: 'Học viên',
    cols: [
      ['studentId', 'Mã học viên'],
      ['name', 'Họ và tên'],
      ['phone', 'Số điện thoại'],
      ['email', 'Email'],
      ['job', 'Nghề nghiệp'],
      ['course', 'Khóa học'],
      ['status', 'Trạng thái'],
      ['totalSessions', 'Số buổi khóa'],
      ['fee', 'Học phí khóa (VNĐ)'],
      ['startDate', 'Ngày bắt đầu'],
      ['endDate', 'Ngày kết thúc dự kiến'],
      ['schedule', 'Lịch học cố định'],
      ['duration', 'Thời lượng buổi (phút)'],
      ['meetLink', 'Link Google Meet'],
      ['goal', 'Mục tiêu'],
      ['notes', 'Ghi chú giáo viên'],
      ['leadId', 'Lead ID'],
      ['source', 'Nguồn'],
      ['legacyKey', 'Nhập từ'],
      ['createdAt', 'Tạo lúc'],
      ['updatedAt', 'Cập nhật lúc'],
      ['renewalSentAt', 'Đã gửi mời gia hạn'],
    ],
  },
  sessions: {
    sheet: 'Buổi học',
    cols: [
      ['sessionId', 'Mã buổi'],
      ['studentId', 'Mã học viên'],
      ['studentName', 'Học viên'],
      ['start', 'Thời gian'],
      ['duration', 'Thời lượng (phút)'],
      ['status', 'Điểm danh'],
      ['topic', 'Chủ đề / kỹ năng'],
      ['content', 'Nội dung đã học'],
      ['homework', 'Bài tập về nhà'],
      ['feedback', 'Nhận xét'],
      ['makeup', 'Buổi học bù'],
      ['calendarEventId', 'Calendar Event ID'],
      ['createdAt', 'Tạo lúc'],
      ['updatedAt', 'Cập nhật lúc'],
      ['remindedAt', 'Đã gửi email nhắc'],
      ['meetLog', 'Dữ liệu Google Meet'],
      ['meetConference', 'Mã cuộc họp Meet'],
      ['meetMinutes', 'Số phút học cùng giáo viên (Meet)'],
      ['eventType', 'Loại lịch'],
      ['leadId', 'Mã khách hàng tiềm năng'],
      ['note', 'Ghi chú lịch'],
    ],
  },
  payments: {
    sheet: 'Thanh toán',
    cols: [
      ['paymentId', 'Mã thanh toán'],
      ['studentId', 'Mã học viên'],
      ['studentName', 'Học viên'],
      ['date', 'Ngày đóng'],
      ['amount', 'Số tiền (VNĐ)'],
      ['method', 'Hình thức'],
      ['reference', 'Mã giao dịch'],
      ['note', 'Ghi chú'],
      ['createdAt', 'Tạo lúc'],
    ],
  },
};

/* ---------- Bảng dữ liệu chung ---------- */

function tableSheet_(name) {
  const t = TABLES[name];
  const ss = spreadsheet_();
  let sh = ss.getSheetByName(t.sheet);
  if (!sh) sh = ss.insertSheet(t.sheet);
  const lastCol = Math.max(sh.getLastColumn(), 1);
  const header = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
  const missing = t.cols.map(function (c) { return c[1]; }).filter(function (l) { return header.indexOf(l) === -1; });
  if (missing.length) {
    const startCol = header.filter(String).length ? sh.getLastColumn() + 1 : 1;
    sh.getRange(1, startCol, 1, missing.length).setValues([missing]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function tableIndex_(name, sh) {
  const header = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
  const idx = {};
  TABLES[name].cols.forEach(function (c) { idx[c[0]] = header.indexOf(c[1]); });
  return { idx: idx, width: header.length };
}

function tableRead_(name) {
  const sh = tableSheet_(name);
  const last = sh.getLastRow();
  const h = tableIndex_(name, sh);
  const rows = last < 2 ? [] : sh.getRange(2, 1, last - 1, h.width).getValues();
  const idKey = TABLES[name].cols[0][0];
  const out = [];
  rows.forEach(function (row, i) {
    const o = { _row: i + 2 };
    TABLES[name].cols.forEach(function (c) {
      const j = h.idx[c[0]];
      o[c[0]] = j >= 0 ? row[j] : '';
    });
    if (o.phone !== undefined) {
      o.phone = String(o.phone || '').replace(/^'/, '');
      if (/^\d{9,10}$/.test(o.phone) && o.phone[0] !== '0') o.phone = '0' + o.phone;
    }
    if (o[idKey]) out.push(o);
  });
  return { sheet: sh, h: h, rows: out };
}

function tableAppend_(name, t, rec) {
  const row = new Array(t.h.width).fill('');
  TABLES[name].cols.forEach(function (c) {
    const j = t.h.idx[c[0]];
    if (j >= 0) row[j] = toCell_(c[0], rec[c[0]]);
  });
  t.sheet.appendRow(row);
  const saved = Object.assign({ _row: t.sheet.getLastRow() }, rec);
  t.rows.push(saved);
  return saved;
}

function tableUpdate_(name, t, rec, changes) {
  Object.keys(changes).forEach(function (k) {
    const j = t.h.idx[k];
    if (j >= 0) t.sheet.getRange(rec._row, j + 1).setValue(toCell_(k, changes[k]));
  });
  Object.assign(rec, changes);
  return rec;
}

function tableDelete_(t, rec) {
  t.sheet.deleteRow(rec._row);
  t.rows = t.rows.filter(function (r) { return r !== rec; });
  t.rows.forEach(function (r) { if (r._row > rec._row) r._row--; });
}

function publicRow_(name, r) {
  const o = {};
  TABLES[name].cols.forEach(function (c) {
    const v = r[c[0]];
    if (v instanceof Date) o[c[0]] = Utilities.formatDate(v, CONFIG.TZ, "yyyy-MM-dd'T'HH:mm:ss");
    else if (typeof v === 'number' || typeof v === 'boolean') o[c[0]] = v;
    else o[c[0]] = v === undefined || v === null ? '' : String(v);
  });
  return o;
}

function nextSeq_(prop, prefix, pad) {
  const props = PropertiesService.getScriptProperties();
  const n = Number(props.getProperty(prop) || 0) + 1;
  props.setProperty(prop, String(n));
  return prefix + ('0000000' + n).slice(-pad);
}

function withLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

function num_(v, min, max, dflt) {
  if (v === undefined || v === null || String(v).trim() === '') return dflt;
  const digits = String(v).replace(/[^\d]/g, ''); // VNĐ không có số lẻ: "6.400.000", "6,400,000" đều là 6400000
  if (!digits) return dflt;
  const n = Number(digits);
  if (!isFinite(n)) return dflt;
  return Math.min(Math.max(Math.round(n), min), max);
}

/** "2026-12-03" → Date 00:00 giờ VN; "" → "" */
function parseDay_(s) {
  s = String(s || '').trim();
  if (!s) return '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw appError_('invalid', 'Ngày không hợp lệ: ' + s);
  return Utilities.parseDate(s, CONFIG.TZ, 'yyyy-MM-dd');
}

/**
 * Đọc lịch học cố định dạng chữ: "T3 20:30; T5 21:30; T7 08:00", "T2, T4, T7 19:00", "T4, T6 lúc 20:00", "CN 9h".
 * Trả về [{dow: 0-6 (CN=0), time: "HH:mm"}]
 */
function parseSchedule_(text) {
  const out = [];
  String(text || '')
    .split(/[;\n|]+/)
    .forEach(function (part) {
      const tm = part.match(/(\d{1,2})\s*(?:[:hg]\s*(\d{2})?)/i);
      if (!tm) return;
      const time = ('0' + tm[1]).slice(-2) + ':' + (tm[2] || '00');
      const days = [];
      const re = /\b(?:T|Thứ\s*)([2-7])\b|\b(CN|Chủ\s*nhật)\b/gi;
      let m;
      while ((m = re.exec(part))) days.push(m[1] ? Number(m[1]) - 1 : 0);
      days.forEach(function (d) {
        if (!out.some(function (o) { return o.dow === d && o.time === time; })) out.push({ dow: d, time: time });
      });
    });
  return out.sort(function (a, b) { return ((a.dow + 6) % 7) - ((b.dow + 6) % 7) || a.time.localeCompare(b.time); });
}

/* ---------- Đọc toàn bộ CRM ---------- */

function adminCrm_() {
  return {
    ok: true,
    students: tableRead_('students').rows.map(function (r) { return publicRow_('students', r); }),
    sessions: tableRead_('sessions').rows.map(function (r) { return publicRow_('sessions', r); }),
    payments: tableRead_('payments').rows.map(function (r) { return publicRow_('payments', r); }),
    digest: digestStatus_(),
  };
}

/* ---------- Học viên ---------- */

function cleanStudent_(s, isNew) {
  const out = {};
  if (s.name !== undefined || isNew) {
    out.name = clean_(s.name, 80);
    if (out.name.length < 2) throw appError_('invalid', 'Thiếu họ tên học viên.');
  }
  if (s.phone !== undefined) {
    const p = String(s.phone || '').trim();
    out.phone = p ? normalizePhone_(p) : '';
    if (p && !out.phone) throw appError_('invalid', 'Số điện thoại không hợp lệ.');
  }
  if (s.email !== undefined) {
    out.email = clean_(s.email, 120).toLowerCase();
    if (out.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(out.email)) throw appError_('invalid', 'Email không hợp lệ.');
  }
  ['job', 'course', 'goal', 'source'].forEach(function (k) { if (s[k] !== undefined) out[k] = clean_(s[k], 120); });
  if (s.notes !== undefined) out.notes = clean_(s.notes, 3000);
  if (s.schedule !== undefined) out.schedule = clean_(s.schedule, 200);
  if (s.meetLink !== undefined) {
    out.meetLink = clean_(s.meetLink, 200);
    if (out.meetLink && !/^https:\/\//.test(out.meetLink)) throw appError_('invalid', 'Link Meet phải bắt đầu bằng https://');
  }
  if (s.status !== undefined || isNew) {
    out.status = s.status || 'ACTIVE';
    if (STUDENT_STATUSES.indexOf(out.status) === -1) throw appError_('invalid', 'Trạng thái học viên không hợp lệ.');
  }
  if (s.totalSessions !== undefined || isNew) out.totalSessions = num_(s.totalSessions, 0, 500, 24);
  if (s.fee !== undefined || isNew) out.fee = num_(s.fee, 0, 1e10, 0);
  if (s.duration !== undefined || isNew) out.duration = num_(s.duration, 15, 240, 60);
  if (s.startDate !== undefined) out.startDate = parseDay_(s.startDate);
  if (s.endDate !== undefined) out.endDate = parseDay_(s.endDate);
  return out;
}

function adminStudentSave_(body) {
  const s = body.student || {};
  return withLock_(function () {
    const t = tableRead_('students');
    const now = new Date();
    if (s.studentId) {
      const rec = t.rows.filter(function (r) { return r.studentId === s.studentId; })[0];
      if (!rec) throw appError_('not_found', 'Không tìm thấy học viên ' + s.studentId + '.');
      const changes = cleanStudent_(s, false);
      changes.updatedAt = now;
      const meetChanged = changes.meetLink !== undefined && changes.meetLink !== String(rec.meetLink || '');
      tableUpdate_('students', t, rec, changes);
      if (changes.name) renameInTables_(rec.studentId, changes.name);
      const calendarUpdated = meetChanged && changes.meetLink ? updateMeetOnEvents_(rec) : 0;
      return { ok: true, student: publicRow_('students', rec), calendarUpdated: calendarUpdated };
    }
    const rec = Object.assign(cleanStudent_(s, true), {
      studentId: nextSeq_('STUDENT_SEQ', 'HV-', 4),
      createdAt: now,
      updatedAt: now,
    });
    const saved = tableAppend_('students', t, rec);
    return { ok: true, student: publicRow_('students', saved) };
  });
}

function renameInTables_(studentId, name) {
  ['sessions', 'payments'].forEach(function (n) {
    const t = tableRead_(n);
    t.rows.forEach(function (r) { if (r.studentId === studentId && r.studentName !== name) tableUpdate_(n, t, r, { studentName: name }); });
  });
}

/** Chuyển khách đăng ký học thử thành học viên. */
function adminConvertLead_(body) {
  const leadId = String(body.leadId || '');
  const sheet = leadsSheet_();
  const lead = findLead_(sheet, function (l) { return l.leadId === leadId; });
  if (!lead) throw appError_('not_found', 'Không tìm thấy khách ' + leadId + '.');
  const existing = tableRead_('students').rows.filter(function (r) { return r.leadId === leadId; })[0];
  if (existing) throw appError_('exists', 'Khách này đã là học viên ' + existing.studentId + '.');

  const s = Object.assign({ name: lead.name, phone: lead.phone, email: lead.email, job: lead.job, goal: lead.goal, source: lead.source }, body.student || {});
  const res = adminStudentSave_({ student: s });
  const student = res.student;
  withLock_(function () {
    const t = tableRead_('students');
    const rec = t.rows.filter(function (r) { return r.studentId === student.studentId; })[0];
    tableUpdate_('students', t, rec, { leadId: leadId });
    student.leadId = leadId;
  });

  let payment = null;
  if (body.payment && num_(body.payment.amount, 0, 1e10, 0) > 0) {
    payment = adminPaymentSave_({ payment: Object.assign({ studentId: student.studentId }, body.payment) }).payment;
  }

  const now = new Date();
  const savedLead = withLock_(function () {
    const fresh = findLead_(sheet, function (l) { return l.leadId === leadId; });
    return updateLead_(sheet, fresh, {
      status: 'PAID',
      updatedAt: now,
      history: appendLine_(fresh.history, stamp_(now) + ' Chuyển thành học viên ' + student.studentId),
    });
  });
  return { ok: true, student: student, payment: payment, lead: publicLead_(savedLead) };
}

/* ---------- Buổi học ---------- */

function cleanSession_(s, isNew) {
  const out = {};
  if (s.start !== undefined || isNew) {
    const d = parseLocal_(String(s.start || ''));
    if (!d) throw appError_('invalid', 'Thời gian buổi học không hợp lệ.');
    out.start = d;
  }
  if (s.duration !== undefined || isNew) out.duration = num_(s.duration, 15, 240, 60);
  if (s.status !== undefined || isNew) {
    out.status = s.status || 'SCHEDULED';
    if (SESSION_STATUSES.indexOf(out.status) === -1) throw appError_('invalid', 'Trạng thái điểm danh không hợp lệ.');
  }
  if (s.topic !== undefined) out.topic = clean_(s.topic, 200);
  if (s.eventType !== undefined || isNew) { out.eventType = s.eventType || 'lesson'; if (['lesson', 'trial', 'test'].indexOf(out.eventType) === -1) throw appError_('invalid', 'Loại lịch không hợp lệ.'); }
  if (s.leadId !== undefined) out.leadId = clean_(s.leadId, 100);
  if (s.studentName !== undefined) out.studentName = clean_(s.studentName, 200);
  if (s.note !== undefined) out.note = clean_(s.note, 3000);
  ['content', 'homework', 'feedback'].forEach(function (k) { if (s[k] !== undefined) out[k] = clean_(s[k], 3000); });
  if (s.makeup !== undefined) out.makeup = s.makeup ? 'Có' : '';
  return out;
}

function studentById_(id) {
  const st = tableRead_('students').rows.filter(function (r) { return r.studentId === id; })[0];
  if (!st) throw appError_('not_found', 'Không tìm thấy học viên ' + id + '.');
  return st;
}

function adminSessionSave_(body) {
  const s = body.session || {};
  return withLock_(function () {
    const t = tableRead_('sessions');
    const now = new Date();
    if (s.sessionId) {
      const rec = t.rows.filter(function (r) { return r.sessionId === s.sessionId; })[0];
      if (!rec) throw appError_('not_found', 'Không tìm thấy buổi học.');
      const changes = cleanSession_(s, false);
      changes.updatedAt = now;
      const moved = changes.start && (!(rec.start instanceof Date) || changes.start.getTime() !== rec.start.getTime());
      const resized = changes.duration && changes.duration !== Number(rec.duration);
      tableUpdate_('sessions', t, rec, changes);
      if (rec.calendarEventId) {
        if (rec.status === 'CANCELLED') {
          deleteCalendarEvent_(rec.calendarEventId);
          tableUpdate_('sessions', t, rec, { calendarEventId: '' });
        } else {
          if (moved || resized || changes.note || changes.studentName || changes.topic) moveCalendarEvent_(rec);
          if (changes.status) colorCalendarEvent_(rec);
        }
      }
      return { ok: true, session: publicRow_('sessions', rec) };
    }
    const clean = cleanSession_(s, true);
    const isLesson = clean.eventType !== 'trial' && clean.eventType !== 'test';
    const st = isLesson ? studentById_(String(s.studentId || '')) : null;
    const rec = Object.assign(clean, { sessionId: nextSeq_('SESSION_SEQ', 'B-', 6), studentId: st ? st.studentId : '', studentName: st ? st.name : clean_(s.studentName || '', 200), createdAt: now, updatedAt: now });
    if (!rec.studentName) throw appError_('invalid', 'Vui lòng nhập tên người tham gia.');
    if (!s.duration && st) rec.duration = Number(st.duration) || 60;
    const saved = tableAppend_('sessions', t, rec);
    if (body.calendar) {
      try {
        if (isLesson) addSessionToCalendar_(st, saved, !!body.notify);
        else addAppointmentToCalendar_(saved);
        tableUpdate_('sessions', t, saved, { calendarEventId: saved.calendarEventId });
      } catch (err) { logError_('sessionCalendar', err); }
    }
    return { ok: true, session: publicRow_('sessions', saved) };
  });
}

function adminSessionDelete_(body) {
  return withLock_(function () {
    const t = tableRead_('sessions');
    const rec = t.rows.filter(function (r) { return r.sessionId === body.sessionId; })[0];
    if (!rec) throw appError_('not_found', 'Không tìm thấy buổi học.');
    if (rec.calendarEventId) deleteCalendarEvent_(rec.calendarEventId);
    tableDelete_(t, rec);
    return { ok: true };
  });
}

/**
 * Tạo các buổi học còn lại theo lịch cố định.
 * Số buổi tạo = số buổi khóa − số buổi đã có (không tính buổi đã hủy), hoặc theo "count".
 */
function adminGenerateSessions_(body) {
  return withLock_(function () {
    const st = studentById_(String(body.studentId || ''));
    const slots = parseSchedule_(st.schedule);
    if (!slots.length) throw appError_('invalid', 'Chưa có lịch học cố định hợp lệ (ví dụ: T3 20:30; T5 21:30).');
    const t = tableRead_('sessions');
    const mine = t.rows.filter(function (r) { return r.studentId === st.studentId && r.status !== 'CANCELLED'; });
    const remaining = Math.max(0, Number(st.totalSessions || 0) - mine.length);
    const count = Math.min(body.count ? num_(body.count, 1, 120, remaining) : remaining, 120);
    if (!count) return { ok: true, created: [], message: 'Học viên đã đủ số buổi theo khóa.' };

    const taken = {};
    mine.forEach(function (r) { if (r.start instanceof Date) taken[Utilities.formatDate(r.start, CONFIG.TZ, "yyyy-MM-dd'T'HH:mm")] = true; });
    const todayStr = Utilities.formatDate(new Date(), CONFIG.TZ, 'yyyy-MM-dd');
    let fromStr = body.from && /^\d{4}-\d{2}-\d{2}$/.test(body.from) ? body.from : todayStr;
    const now = new Date();
    const created = [];
    let day = Utilities.parseDate(fromStr, CONFIG.TZ, 'yyyy-MM-dd');
    for (let i = 0; i < 800 && created.length < count; i++) {
      const dayStr = Utilities.formatDate(day, CONFIG.TZ, 'yyyy-MM-dd');
      const dow = Number(Utilities.formatDate(day, CONFIG.TZ, 'u')) % 7; // u: 1=Thứ Hai … 7=Chủ nhật
      slots.forEach(function (slot) {
        if (slot.dow !== dow || created.length >= count) return;
        const key = dayStr + 'T' + slot.time;
        const start = parseLocal_(key);
        if (taken[key] || start.getTime() < now.getTime()) return;
        taken[key] = true;
        created.push(
          tableAppend_('sessions', t, {
            sessionId: nextSeq_('SESSION_SEQ', 'B-', 6),
            studentId: st.studentId,
            studentName: st.name,
            start: start,
            duration: Number(st.duration) || 60,
            status: 'SCHEDULED',
            createdAt: now,
            updatedAt: now,
          })
        );
      });
      day = new Date(day.getTime() + 24 * 3600 * 1000);
    }

    let calendarErrors = 0;
    if (body.calendar) {
      created.forEach(function (sess) {
        try {
          addSessionToCalendar_(st, sess, !!body.notify);
          tableUpdate_('sessions', t, sess, { calendarEventId: sess.calendarEventId });
        } catch (err) {
          calendarErrors++;
          logError_('generateCalendar', err);
        }
      });
    }
    return {
      ok: true,
      created: created.map(function (r) { return publicRow_('sessions', r); }),
      student: publicRow_('students', studentById_(st.studentId)),
      calendarErrors: calendarErrors,
    };
  });
}

/** Thêm 1 buổi vào Google Calendar. Buổi đầu tiên tạo link Meet cố định cho học viên. */
function addSessionToCalendar_(st, sess, notify) {
  const end = new Date(sess.start.getTime() + (Number(sess.duration) || 60) * 60000);
  const summary = 'Học 1-1: ' + st.name + ' (' + CONFIG.BRAND + ')';
  const description = sessionDescription_(st, sess);
  const attendees = notify && st.email ? [{ email: st.email, displayName: st.name }] : [];

  if (typeof Calendar !== 'undefined') {
    const resource = {
      summary: summary,
      description: description,
      start: { dateTime: sess.start.toISOString(), timeZone: CONFIG.TZ },
      end: { dateTime: end.toISOString(), timeZone: CONFIG.TZ },
      attendees: attendees,
      reminders: CALENDAR_REMINDERS,
      colorId: SESSION_COLORS.SCHEDULED,
    };
    let opts = { sendUpdates: attendees.length ? 'all' : 'none' };
    if (st.meetLink) {
      resource.location = st.meetLink;
    } else {
      resource.conferenceData = { createRequest: { requestId: Utilities.getUuid(), conferenceSolutionKey: { type: 'hangoutsMeet' } } };
      opts.conferenceDataVersion = 1;
    }
    const ev = Calendar.Events.insert(resource, 'primary', opts);
    sess.calendarEventId = ev.id;
    if (!st.meetLink && ev.hangoutLink) {
      st.meetLink = ev.hangoutLink;
      const t = tableRead_('students');
      const rec = t.rows.filter(function (r) { return r.studentId === st.studentId; })[0];
      if (rec) tableUpdate_('students', t, rec, { meetLink: ev.hangoutLink, updatedAt: new Date() });
    }
    return;
  }
  const ev = CalendarApp.getDefaultCalendar().createEvent(summary, sess.start, end, {
    description: description,
    location: st.meetLink || '',
    guests: attendees.length ? st.email : '',
    sendInvites: attendees.length > 0,
  });
  sess.calendarEventId = ev.getId();
}

function sessionDescription_(st, sess) {
  return [
    st.meetLink ? 'Google Meet: ' + st.meetLink : '',
    'Mã học viên: ' + st.studentId,
    st.course ? 'Khóa học: ' + st.course : '',
    st.phone ? 'SĐT: ' + st.phone : '',
    sess.topic ? 'Chủ đề: ' + sess.topic : '',
    sess.note ? 'Ghi chú: ' + sess.note : '',
  ].filter(String).join('\n');
}

/** Đổi link Meet riêng của học viên → cập nhật các buổi sắp tới đã có trên Google Calendar. */
function updateMeetOnEvents_(st) {
  if (typeof Calendar === 'undefined') return 0;
  const now = Date.now();
  let n = 0;
  tableRead_('sessions').rows.forEach(function (sess) {
    if (sess.studentId !== st.studentId || !sess.calendarEventId || sess.status !== 'SCHEDULED') return;
    if (!(sess.start instanceof Date) || sess.start.getTime() < now) return;
    try {
      // Bỏ phòng Meet tự tạo trước đó (nếu có) để chỉ còn link riêng của học viên
      Calendar.Events.patch({ location: st.meetLink, description: sessionDescription_(st, sess), conferenceData: null }, 'primary', stripCalId_(sess.calendarEventId), { sendUpdates: 'none', conferenceDataVersion: 1 });
      n++;
    } catch (err) {
      logError_('updateMeetOnEvents', err);
    }
  });
  return n;
}

/** Chạy sau khi sửa link Meet trực tiếp trong Sheet: đưa link mới vào các buổi sắp tới trên Google Calendar. */
function refreshMeetLinks() {
  let n = 0;
  tableRead_('students').rows.forEach(function (st) { if (st.meetLink) n += updateMeetOnEvents_(st); });
  uiAlert_('Đã cập nhật link Meet cho ' + n + ' buổi sắp tới trên Google Calendar.');
  return n;
}

function addAppointmentToCalendar_(sess) {
  const end = new Date(sess.start.getTime() + (Number(sess.duration) || 60) * 60000);
  const kind = sess.eventType === 'trial' ? 'Học thử' : 'Test đầu vào';
  const summary = kind + ': ' + sess.studentName + ' (' + CONFIG.BRAND + ')';
  const description = [kind, 'Người tham gia: ' + sess.studentName, sess.note ? 'Ghi chú: ' + sess.note : ''].filter(String).join('\\n');
  if (typeof Calendar !== 'undefined') {
    const ev = Calendar.Events.insert({ summary: summary, description: description, start: { dateTime: sess.start.toISOString(), timeZone: CONFIG.TZ }, end: { dateTime: end.toISOString(), timeZone: CONFIG.TZ }, reminders: CALENDAR_REMINDERS, colorId: SESSION_COLORS.SCHEDULED }, 'primary', { sendUpdates: 'none' });
    sess.calendarEventId = ev.id;
  } else {
    const ev = CalendarApp.getDefaultCalendar().createEvent(summary, sess.start, end, { description: description });
    sess.calendarEventId = ev.getId();
  }
}

function moveCalendarEvent_(sess) {
  const end = new Date(sess.start.getTime() + (Number(sess.duration) || 60) * 60000);
  try {
    if (typeof Calendar !== 'undefined') {
      const kind = sess.eventType === 'trial' ? 'Học thử' : sess.eventType === 'test' ? 'Test đầu vào' : 'Học 1-1';
      const description = sess.eventType === 'trial' || sess.eventType === 'test'
        ? [kind, 'Người tham gia: ' + sess.studentName, sess.note ? 'Ghi chú: ' + sess.note : ''].filter(String).join('\\n')
        : sessionDescription_(studentById_(sess.studentId), sess);
      Calendar.Events.patch(
        { summary: kind + ': ' + sess.studentName + ' (' + CONFIG.BRAND + ')', description: description, start: { dateTime: sess.start.toISOString(), timeZone: CONFIG.TZ }, end: { dateTime: end.toISOString(), timeZone: CONFIG.TZ } },
        'primary', stripCalId_(sess.calendarEventId), { sendUpdates: 'all' }
      );
      return;
    }
    const ev = CalendarApp.getDefaultCalendar().getEventById(sess.calendarEventId);
    if (ev) ev.setTime(sess.start, end);
  } catch (err) {
    logError_('moveCalendarEvent', err);
  }
}

/* ---------- Thanh toán ---------- */

function adminPaymentSave_(body) {
  const p = body.payment || {};
  return withLock_(function () {
    const t = tableRead_('payments');
    const now = new Date();
    const changes = {};
    if (p.amount !== undefined || !p.paymentId) {
      changes.amount = num_(p.amount, 0, 1e10, 0);
      if (!changes.amount) throw appError_('invalid', 'Số tiền phải lớn hơn 0.');
    }
    if (p.date !== undefined) changes.date = parseDay_(p.date);
    ['method', 'reference'].forEach(function (k) { if (p[k] !== undefined) changes[k] = clean_(p[k], 80); });
    if (p.note !== undefined) changes.note = clean_(p.note, 500);
    if (p.paymentId) {
      const rec = t.rows.filter(function (r) { return r.paymentId === p.paymentId; })[0];
      if (!rec) throw appError_('not_found', 'Không tìm thấy khoản thanh toán.');
      tableUpdate_('payments', t, rec, changes);
      return { ok: true, payment: publicRow_('payments', rec) };
    }
    const st = studentById_(String(p.studentId || ''));
    const saved = tableAppend_(
      'payments',
      t,
      Object.assign({ date: changes.date === undefined ? parseDay_(Utilities.formatDate(now, CONFIG.TZ, 'yyyy-MM-dd')) : changes.date }, changes, {
        paymentId: nextSeq_('PAYMENT_SEQ', 'TT-', 5),
        studentId: st.studentId,
        studentName: st.name,
        createdAt: now,
      })
    );
    return { ok: true, payment: publicRow_('payments', saved) };
  });
}

function adminPaymentDelete_(body) {
  return withLock_(function () {
    const t = tableRead_('payments');
    const rec = t.rows.filter(function (r) { return r.paymentId === body.paymentId; })[0];
    if (!rec) throw appError_('not_found', 'Không tìm thấy khoản thanh toán.');
    tableDelete_(t, rec);
    return { ok: true };
  });
}

/* ---------- Nhập dữ liệu từ file quản lý học viên cũ ---------- */

/**
 * Đồng bộ từ file quản lý cũ (chạy bao nhiêu lần cũng được):
 * - Học viên mới trong file → thêm. Học viên đã có → cập nhật các ô có dữ liệu trong file.
 * - Buổi học khớp theo ngày: có rồi thì cập nhật điểm danh/nội dung, chưa có thì thêm.
 * - Thanh toán khớp theo ngày + số tiền: chưa có thì thêm.
 * Không xóa gì Annie đã nhập trên trang quản trị; ô trống trong file không ghi đè.
 */
function adminImportLegacy_(body) {
  const id = clean_(body.spreadsheetId, 100) || LEGACY_SPREADSHEET_ID;
  let src;
  try {
    src = SpreadsheetApp.openById(id);
  } catch (err) {
    throw appError_('not_found', 'Không mở được file cũ. Kiểm tra tài khoản Google đang chạy hệ thống có quyền xem file này.');
  }
  const summary = { students: 0, updated: 0, sessions: 0, sessionsUpdated: 0, payments: 0, skipped: [] };
  const byKey = {};
  tableRead_('students').rows.forEach(function (r) { if (r.legacyKey) byKey[r.legacyKey] = r.studentId; });
  const statusMap = { 'đang học': 'ACTIVE', 'sắp học': 'PENDING', 'chưa xác nhận': 'PENDING', 'đang chờ phản hồi': 'PENDING', 'bảo lưu': 'PAUSED', 'hoàn thành': 'COMPLETED', 'đã hoàn thành': 'COMPLETED', 'nghỉ học': 'DROPPED', 'đã nghỉ': 'DROPPED' };
  const attMap = { 'có mặt': 'PRESENT', 'vắng có phép': 'EXCUSED', 'vắng không phép': 'ABSENT', 'vắng': 'ABSENT', 'hủy': 'CANCELLED', 'nghỉ': 'CANCELLED' };
  const dayKey = function (d) { return d instanceof Date ? Utilities.formatDate(d, CONFIG.TZ, 'yyyy-MM-dd') : ''; };

  src.getSheets().forEach(function (sh) {
    const values = sh.getDataRange().getDisplayValues();
    const kv = {};
    values.slice(0, 25).forEach(function (row) { if (row[0] && kv[row[0].trim()] === undefined) kv[row[0].trim()] = String(row[1] || '').trim(); });
    const name = kv['Họ và tên'];
    if (!name) return;
    const key = id + ':' + sh.getName();

    // Hồ sơ: chỉ đưa vào các ô có dữ liệu
    const prof = { name: name };
    const phone = normalizePhone_(kv['Số điện thoại'] || '');
    if (phone) prof.phone = phone;
    if (/@/.test(kv['Email'] || '')) prof.email = kv['Email'];
    if (kv['Khóa học']) prof.course = kv['Khóa học'];
    const stt = statusMap[(kv['Trạng thái học viên'] || '').toLowerCase()];
    if (stt) prof.status = stt;
    const fee = moneyOf_(kv['Giá khóa học (VNĐ)']);
    if (fee) prof.fee = fee;
    const sd = dayOf_(kv['Ngày bắt đầu']);
    if (sd) prof.startDate = sd;
    const ed = dayOf_(kv['Ngày kết thúc dự kiến']);
    if (ed) prof.endDate = ed;
    if (kv['Lịch học cố định']) prof.schedule = kv['Lịch học cố định'];
    const meetKey = Object.keys(kv).filter(function (k) { return /meet/i.test(k); })[0];
    const meetVal = meetKey ? String(kv[meetKey]).match(/(https:\/\/)?meet\.google\.com\/[a-z0-9-]+/i) : null;
    if (meetVal) prof.meetLink = /^https/.test(meetVal[0]) ? meetVal[0] : 'https://' + meetVal[0];

    let studentId = byKey[key];
    try {
      if (studentId) {
        adminStudentSave_({ student: Object.assign({ studentId: studentId }, prof) });
        summary.updated++;
      } else {
        const created = adminStudentSave_({ student: Object.assign({ status: 'ACTIVE', totalSessions: 24, duration: 60, source: 'File quản lý cũ' }, prof) }).student;
        studentId = created.studentId;
        withLock_(function () {
          const t = tableRead_('students');
          const rec = t.rows.filter(function (r) { return r.studentId === studentId; })[0];
          tableUpdate_('students', t, rec, { legacyKey: key });
        });
        byKey[key] = studentId;
        summary.students++;
      }
    } catch (err) {
      summary.skipped.push(name + ' (' + (err.message || 'lỗi') + ')');
      return;
    }

    // Buổi học đang có của học viên, khớp theo ngày
    const mineByDay = {};
    tableRead_('sessions').rows.forEach(function (r) {
      if (r.studentId === studentId && r.start instanceof Date) mineByDay[dayKey(r.start)] = r;
    });

    const sh_ = values.findIndex(function (r) { return r[0] === 'Buổi' && r[1] === 'Ngày học'; });
    if (sh_ >= 0) {
      for (let i = sh_ + 1; i < values.length; i++) {
        const r = values[i];
        if (/LỊCH SỬ|GHI CHÚ/.test(r.join(' '))) break;
        const day = dayOf_(r[1]);
        if (!day) continue;
        const tm = String(r[2] || '').match(/(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})/);
        const att = attMap[String(r[4] || '').trim().toLowerCase()];
        const fields = {};
        if (tm) {
          fields.start = day + 'T' + ('0' + tm[1]).slice(-2) + ':' + tm[2];
          const dur = (Number(tm[3]) * 60 + Number(tm[4])) - (Number(tm[1]) * 60 + Number(tm[2]));
          if (dur > 0) fields.duration = dur;
        }
        if (att) fields.status = att;
        if (r[3]) fields.topic = r[3];
        if (r[5]) fields.content = r[5];
        if (r[6]) fields.homework = r[6];
        const fb = [r[7], r[9]].filter(String).join(' — ');
        if (fb) fields.feedback = fb;
        if (/^(có|x|yes|1)$/i.test(String(r[8] || '').trim())) fields.makeup = true;

        const old = mineByDay[day];
        try {
          if (old) {
            const changes = {};
            const oldStart = Utilities.formatDate(old.start, CONFIG.TZ, "yyyy-MM-dd'T'HH:mm");
            if (fields.start && fields.start !== oldStart) changes.start = fields.start;
            if (fields.duration && fields.duration !== Number(old.duration)) changes.duration = fields.duration;
            ['status', 'topic', 'content', 'homework', 'feedback'].forEach(function (k) { if (fields[k] && fields[k] !== String(old[k] || '')) changes[k] = fields[k]; });
            if (fields.makeup && !old.makeup) changes.makeup = true;
            if (Object.keys(changes).length) {
              adminSessionSave_({ session: Object.assign({ sessionId: old.sessionId }, changes) });
              summary.sessionsUpdated++;
            }
          } else {
            const rec = adminSessionSave_({ session: Object.assign({ studentId: studentId, start: day + 'T00:00', duration: 60, status: 'SCHEDULED' }, fields) }).session;
            mineByDay[day] = { sessionId: rec.sessionId, start: parseLocal_(rec.start.slice(0, 16)), duration: rec.duration, status: rec.status };
            summary.sessions++;
          }
        } catch (err) {
          logError_('importSession', err);
        }
      }
    }

    // Thanh toán: khớp theo ngày + số tiền
    const paid = {};
    tableRead_('payments').rows.forEach(function (p) {
      if (p.studentId === studentId) {
        const k = dayKey(p.date) + '|' + Number(p.amount);
        paid[k] = (paid[k] || 0) + 1;
      }
    });
    const ph = values.findIndex(function (r) { return r[0] === 'Lần đóng' && r[2] && /Số tiền/.test(r[2]); });
    if (ph >= 0) {
      for (let i = ph + 1; i < values.length; i++) {
        const r = values[i];
        const amount = moneyOf_(r[2]);
        if (!amount) continue;
        const date = dayOf_(r[1]);
        const k = date + '|' + amount;
        if (paid[k]) {
          paid[k]--;
          continue;
        }
        adminPaymentSave_({
          payment: { studentId: studentId, date: date, amount: amount, method: r[3] || '', reference: r[4] || '', note: r[5] || 'Nhập từ file quản lý cũ' },
        });
        summary.payments++;
      }
    }
  });
  return { ok: true, summary: summary };
}

/** "3,000,000 ₫" → 3000000 */
function moneyOf_(s) {
  const d = String(s || '').replace(/[^\d]/g, '');
  return d ? Number(d) : 0;
}

/** "27/10/2026" → "2026-10-27"; ngày không hợp lệ → "" */
function dayOf_(s) {
  const m = String(s || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m || m[3] === '1900') return '';
  return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
}

function setupCrm_() {
  const colors = { ACTIVE: '#DCFCE7', PENDING: '#FEF3C7', PAUSED: '#E0E7FF', COMPLETED: '#DBEAFE', DROPPED: '#E5E7EB' };
  const st = tableSheet_('students');
  const sess = tableSheet_('sessions');
  const pay = tableSheet_('payments');
  [st, sess, pay].forEach(function (sh) { sh.getRange(1, 1, 1, sh.getLastColumn()).setBackground('#9F1239').setFontColor('#ffffff'); });
  const hs = tableIndex_('students', st);
  const rows = Math.max(st.getMaxRows() - 1, 1);
  st.getRange(2, hs.idx.status + 1, rows, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(STUDENT_STATUSES, true).build());
  st.getRange(2, hs.idx.fee + 1, rows, 1).setNumberFormat('#,##0');
  st.getRange(2, hs.idx.startDate + 1, rows, 2).setNumberFormat('dd/MM/yyyy');
  st.getRange(2, hs.idx.phone + 1, rows, 1).setNumberFormat('@');
  const range = st.getRange(2, hs.idx.status + 1, rows, 1);
  st.setConditionalFormatRules(Object.keys(colors).map(function (k) {
    return SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(k).setBackground(colors[k]).setRanges([range]).build();
  }));
  const hx = tableIndex_('sessions', sess);
  const r2 = Math.max(sess.getMaxRows() - 1, 1);
  sess.getRange(2, hx.idx.start + 1, r2, 1).setNumberFormat('dd/MM/yyyy HH:mm');
  sess.getRange(2, hx.idx.status + 1, r2, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(SESSION_STATUSES, true).build());
  const hp = tableIndex_('payments', pay);
  const r3 = Math.max(pay.getMaxRows() - 1, 1);
  pay.getRange(2, hp.idx.date + 1, r3, 1).setNumberFormat('dd/MM/yyyy');
  pay.getRange(2, hp.idx.amount + 1, r3, 1).setNumberFormat('#,##0');
}

/** Menu: nhập học viên từ file quản lý cũ */
function importLegacyStudents() {
  setupCrm_();
  const res = adminImportLegacy_({});
  const s = res.summary;
  uiAlert_(
    'Học viên: thêm ' + s.students + ', cập nhật ' + s.updated + '. Buổi học: thêm ' + s.sessions + ', cập nhật ' + s.sessionsUpdated + '. Thanh toán: thêm ' + s.payments + '.' +
      (s.skipped.length ? '\n\nBỏ qua: ' + s.skipped.join(', ') : '')
  );
}

/* ============================== LỊCH GOOGLE + EMAIL MỖI SÁNG ============================== */

// Nhắc trên điện thoại (ứng dụng Google Calendar): trước 30 phút
const CALENDAR_REMINDERS = { useDefault: false, overrides: [{ method: 'popup', minutes: 30 }] };
// Màu sự kiện theo điểm danh: Lam = sắp học, Xanh lá = có mặt, Vàng = vắng có phép, Đỏ = vắng không phép, Xám = hủy
const SESSION_COLORS = { SCHEDULED: '9', PRESENT: '10', EXCUSED: '5', ABSENT: '11', CANCELLED: '8' };
const DIGEST_HOUR = 6;

function colorCalendarEvent_(sess) {
  if (!sess.calendarEventId || typeof Calendar === 'undefined') return;
  try {
    Calendar.Events.patch({ colorId: SESSION_COLORS[sess.status] || SESSION_COLORS.SCHEDULED }, 'primary', stripCalId_(sess.calendarEventId), { sendUpdates: 'none' });
  } catch (err) {
    logError_('colorCalendarEvent', err);
  }
}

/** Đưa mọi buổi sắp tới chưa có trên Google Calendar lên lịch (mỗi lần tối đa 80 buổi). */
function adminSyncCalendar_() {
  return withLock_(function () {
    const t = tableRead_('sessions');
    const students = {};
    tableRead_('students').rows.forEach(function (r) { students[r.studentId] = r; });
    const now = Date.now();
    const todo = t.rows
      .filter(function (r) { return r.status === 'SCHEDULED' && !r.calendarEventId && r.start instanceof Date && r.start.getTime() > now && students[r.studentId]; })
      .sort(function (a, b) { return a.start - b.start; });
    let added = 0;
    let errors = 0;
    todo.slice(0, 80).forEach(function (sess) {
      try {
        addSessionToCalendar_(students[sess.studentId], sess, false);
        tableUpdate_('sessions', t, sess, { calendarEventId: sess.calendarEventId, updatedAt: new Date() });
        added++;
      } catch (err) {
        errors++;
        logError_('syncCalendar', err);
      }
    });
    return { ok: true, added: added, errors: errors, left: Math.max(0, todo.length - 80), sessions: adminCrm_().sessions };
  });
}

function syncCalendar() {
  const r = adminSyncCalendar_();
  uiAlert_('Đã đưa ' + r.added + ' buổi học lên Google Calendar.' + (r.errors ? ' ' + r.errors + ' buổi bị lỗi.' : '') + (r.left ? ' Còn ' + r.left + ' buổi, chạy lại lần nữa.' : ''));
}

/* ---------- Email lịch dạy mỗi sáng ---------- */

function digestStatus_() {
  const fns = ScriptApp.getProjectTriggers().map(function (tr) { return tr.getHandlerFunction(); });
  return {
    on: fns.indexOf('sendDailyDigest') >= 0,
    hour: DIGEST_HOUR,
    email: prop_('NOTIFY_EMAIL') || CONFIG.DEFAULT_NOTIFY_EMAIL,
    studentReminders: fns.indexOf('sendStudentReminders') >= 0,
    calendarSync: fns.indexOf('calendarSync') >= 0,
    lastCalendarSync: prop_('CAL_LAST_SYNC_AT') || '',
    lastMeetSync: prop_('MEET_LAST_SYNC_AT') || '',
    meetSyncSummary: prop_('MEET_LAST_SYNC_SUMMARY') || '',
    reminderMinutes: REMINDER_MINUTES,
  };
}

/* ---------- Email nhắc học viên trước buổi học ---------- */

const REMINDER_MINUTES = 30;

function setStudentReminders_(on) {
  ScriptApp.getProjectTriggers().forEach(function (tr) {
    if (tr.getHandlerFunction() === 'sendStudentReminders') ScriptApp.deleteTrigger(tr);
  });
  if (on) ScriptApp.newTrigger('sendStudentReminders').timeBased().everyMinutes(5).create();
  return digestStatus_();
}

function enableStudentReminders() {
  setStudentReminders_(true);
  uiAlert_('Đã bật. Học viên có email sẽ nhận email nhắc khoảng ' + REMINDER_MINUTES + ' phút trước mỗi buổi học.');
}

/** Chạy mỗi 5 phút: gửi email cho học viên có buổi học bắt đầu trong khoảng 35 phút tới. */
function sendStudentReminders() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return;
  try {
    const now = Date.now();
    const t = tableRead_('sessions');
    const due = t.rows.filter(function (r) {
      if (r.status !== 'SCHEDULED' || r.remindedAt || !(r.start instanceof Date)) return false;
      const mins = (r.start.getTime() - now) / 60000;
      return mins > 0 && mins <= REMINDER_MINUTES + 5;
    });
    if (!due.length) return;
    const students = {};
    tableRead_('students').rows.forEach(function (r) { students[r.studentId] = r; });
    const counted = {};
    t.rows
      .filter(function (r) { return r.status !== 'CANCELLED' && r.start instanceof Date; })
      .sort(function (a, b) { return a.start - b.start; })
      .forEach(function (r) { counted[r.studentId] = (counted[r.studentId] || 0) + 1; r._no = counted[r.studentId]; });

    due.forEach(function (sess) {
      const st = students[sess.studentId];
      let note = 'Không có email';
      try {
        if (st && st.email && MailApp.getRemainingDailyQuota() > 0) {
          const prev = t.rows
            .filter(function (r) { return r.studentId === sess.studentId && r.start instanceof Date && r.start < sess.start && r.homework; })
            .sort(function (a, b) { return b.start - a.start; })[0];
          MailApp.sendEmail({ to: st.email, subject: reminderSubject_(sess), htmlBody: reminderHtml_(st, sess, prev), name: 'Coach Annie – ' + CONFIG.BRAND });
          note = '';
        }
      } catch (err) {
        logError_('studentReminder', err);
        note = 'Lỗi gửi';
      }
      tableUpdate_('sessions', t, sess, { remindedAt: note ? note : new Date() });
    });
  } finally {
    lock.releaseLock();
  }
}

function reminderSubject_(sess) {
  return 'Nhắc lịch học ' + Utilities.formatDate(sess.start, CONFIG.TZ, 'HH:mm') + ' hôm nay – ' + CONFIG.BRAND;
}

function reminderHtml_(st, sess, prev) {
  const tz = CONFIG.TZ;
  const DOW = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  const end = new Date(sess.start.getTime() + (Number(sess.duration) || 60) * 60000);
  const when = DOW[Number(Utilities.formatDate(sess.start, tz, 'u')) % 7] + ' ' + Utilities.formatDate(sess.start, tz, 'dd/MM') + ', ' +
    Utilities.formatDate(sess.start, tz, 'HH:mm') + '–' + Utilities.formatDate(end, tz, 'HH:mm');
  const li = function (k, v) { return '<li style="margin:4px 0"><b>' + k + ':</b> ' + v + '</li>'; };
  const meet = st.meetLink
    ? '<p style="margin:20px 0"><a href="' + esc_(st.meetLink) + '" style="background:#9F1239;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:bold">Vào phòng học Google Meet</a></p>' +
      '<p style="margin:0;color:#5e5254;font-size:13px">Link cố định của bạn, dùng cho mọi buổi: <a href="' + esc_(st.meetLink) + '" style="color:#9F1239">' + esc_(st.meetLink.replace(/^https:\/\//, '')) + '</a></p>'
    : '';
  const zalo = prop_('ZALO_PHONE');
  const body =
    '<p>Annie nhắc bạn buổi học sắp bắt đầu:</p><ul style="padding-left:20px;margin:0">' +
    li('Thời gian', esc_(when)) +
    li('Buổi', sess._no + '/' + (st.totalSessions || '?') + (st.course ? ' – ' + esc_(st.course) : '')) +
    (sess.topic ? li('Chủ đề', esc_(sess.topic)) : '') +
    '</ul>' + meet +
    (prev ? '<p style="margin-top:20px"><b>Bài tập buổi trước:</b> ' + esc_(prev.homework) + '</p>' : '') +
    '<p style="margin-top:20px">Nếu cần đổi lịch, bạn nhắn Annie' + (zalo ? ' qua Zalo <a href="https://zalo.me/' + esc_(zalo) + '" style="color:#9F1239">' + esc_(zalo) + '</a>' : '') + ' trước giờ học nhé.</p>' +
    '<p>Hẹn gặp bạn trong lớp!</p>';
  return emailShell_('Chào ' + esc_(st.name) + ',', body);
}

function setDigest_(on) {
  ScriptApp.getProjectTriggers().forEach(function (tr) {
    if (tr.getHandlerFunction() === 'sendDailyDigest') ScriptApp.deleteTrigger(tr);
  });
  if (on) ScriptApp.newTrigger('sendDailyDigest').timeBased().everyDays(1).atHour(DIGEST_HOUR).nearMinute(0).inTimezone(CONFIG.TZ).create();
  return digestStatus_();
}

function adminDigest_(body) {
  if (body.calendarSync !== undefined) return { ok: true, digest: setCalendarSync_(!!body.calendarSync) };
  if (body.studentReminders !== undefined) return { ok: true, digest: setStudentReminders_(!!body.studentReminders) };
  if (body.test) {
    sendDailyDigest();
    return { ok: true, digest: digestStatus_(), sent: true };
  }
  return { ok: true, digest: setDigest_(!!body.on) };
}

function enableDailyDigest() {
  setDigest_(true);
  uiAlert_('Đã bật. Mỗi sáng khoảng ' + DIGEST_HOUR + ' giờ, Annie nhận email lịch dạy trong ngày.');
}

function uiAlert_(msg) {
  try {
    SpreadsheetApp.getUi().alert(msg);
  } catch (e) {
    Logger.log(msg);
  }
}

/** Email gửi Annie mỗi sáng: lịch dạy hôm nay, học thử, ngày mai, việc cần làm. */
function sendDailyDigest() {
  const tz = CONFIG.TZ;
  const now = new Date();
  const today = Utilities.formatDate(now, tz, 'yyyy-MM-dd');
  const tomorrow = Utilities.formatDate(new Date(now.getTime() + 864e5), tz, 'yyyy-MM-dd');
  const dayOf = function (d) { return d instanceof Date ? Utilities.formatDate(d, tz, 'yyyy-MM-dd') : ''; };
  const hm = function (d) { return Utilities.formatDate(d, tz, 'HH:mm'); };
  const DOW = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  const dowOf = function (d) { return DOW[Number(Utilities.formatDate(d, tz, 'u')) % 7]; };

  const students = {};
  tableRead_('students').rows.forEach(function (r) { students[r.studentId] = r; });
  const sessions = tableRead_('sessions').rows.filter(function (r) { return r.start instanceof Date; });
  const counted = {};
  sessions
    .filter(function (r) { return r.status !== 'CANCELLED'; })
    .sort(function (a, b) { return a.start - b.start; })
    .forEach(function (r) {
      counted[r.studentId] = (counted[r.studentId] || 0) + 1;
      r._no = counted[r.studentId];
    });
  const live = function (day) {
    return sessions.filter(function (r) { return r.status !== 'CANCELLED' && dayOf(r.start) === day; }).sort(function (a, b) { return a.start - b.start; });
  };
  const leads = readLeads_(leadsSheet_());
  const trials = function (day) {
    return leads.filter(function (l) { return l.status === 'TRIAL_BOOKED' && l.trialAt instanceof Date && dayOf(l.trialAt) === day; }).sort(function (a, b) { return a.trialAt - b.trialAt; });
  };

  const row = function (time, title, sub, link) {
    return '<tr><td style="padding:8px 12px 8px 0;vertical-align:top;font-weight:bold;color:#9F1239;white-space:nowrap">' + time + '</td><td style="padding:8px 0;border-bottom:1px solid #f3d9e0"><b>' + esc_(title) + '</b>' +
      (sub ? '<br><span style="color:#5e5254;font-size:13px">' + esc_(sub) + '</span>' : '') +
      (link ? '<br><a href="' + esc_(link) + '" style="color:#9F1239;font-size:13px">Vào Google Meet</a>' : '') + '</td></tr>';
  };
  const block = function (title, rowsHtml, empty) {
    return '<h3 style="margin:24px 0 6px;font-size:16px">' + title + '</h3>' + (rowsHtml ? '<table style="border-collapse:collapse;width:100%">' + rowsHtml + '</table>' : '<p style="color:#5e5254;margin:0">' + empty + '</p>');
  };
  const sessRows = function (list) {
    return list.map(function (r) {
      const st = students[r.studentId] || {};
      const sub = ['Buổi ' + r._no + '/' + (st.totalSessions || '?'), st.course, r.topic].filter(String).join(' · ');
      return row(hm(r.start), r.studentName, sub, st.meetLink);
    }).join('');
  };
  const trialRows = function (list) {
    return list.map(function (l) { return row(hm(l.trialAt), 'Học thử: ' + l.name, [l.phone, l.job, l.goal].filter(String).join(' · '), l.meetLink); }).join('');
  };

  const todayS = live(today);
  const todayT = trials(today);
  const tomorrowS = live(tomorrow);
  const tomorrowT = trials(tomorrow);
  const overdue = sessions.filter(function (r) { return r.status === 'SCHEDULED' && r.start.getTime() < now.getTime(); });
  const newLeads = leads.filter(function (l) { return l.status === 'NEW'; });
  const ending = Object.keys(students).filter(function (id) {
    const st = students[id];
    if (st.status !== 'ACTIVE' || !Number(st.totalSessions)) return false;
    const used = sessions.filter(function (r) { return r.studentId === id && (r.status === 'PRESENT' || r.status === 'ABSENT'); }).length;
    return Number(st.totalSessions) - used <= 3;
  });

  const renewed = sendRenewalOffers_(tableRead_('students').rows, sessions);
  const follow = trialFollowUps_(leads);
  const followHtml = follow.length
    ? '<h3 style="margin:24px 0 6px;font-size:16px">Khách học thử chưa chốt, nên nhắn lại</h3><table style="border-collapse:collapse;width:100%">' +
      follow.map(function (f) {
        const l = f.lead;
        const first = String(l.name || '').trim().split(/\s+/).pop();
        const msg = 'Chào ' + first + ', Annie đây. Sau buổi học thử, bạn thấy cách học 1-1 có hợp với lịch và mục tiêu của bạn không? Nếu bạn muốn, Annie gửi bạn lộ trình cụ thể cho ' + (l.goal ? 'mục tiêu "' + l.goal + '"' : 'mục tiêu của bạn') + ' nhé.';
        return '<tr><td style="padding:8px 0;border-bottom:1px solid #f3d9e0"><b>' + esc_(l.name) + '</b> · học thử ' + f.days + ' ngày trước' +
          (l.phone ? ' · <a href="https://zalo.me/' + esc_(l.phone) + '" style="color:#9F1239">Nhắn Zalo ' + esc_(l.phone) + '</a>' : '') +
          '<br><span style="color:#5e5254;font-size:13px">Gợi ý tin nhắn: ' + esc_(msg) + '</span></td></tr>';
      }).join('') + '</table>'
    : '';

  const todo = [];
  if (renewed.length) todo.push('Đã tự gửi email tổng kết và mời gia hạn cho: ' + renewed.join(', '));
  if (overdue.length) todo.push(overdue.length + ' buổi đã qua chưa điểm danh');
  if (newLeads.length) todo.push(newLeads.length + ' khách đăng ký mới chưa liên hệ');
  if (ending.length) todo.push('Sắp hết khóa, nên tư vấn gia hạn: ' + ending.map(function (id) { return students[id].name; }).join(', '));

  const total = todayS.length + todayT.length;
  const adminUrl = prop_('ADMIN_URL');
  const html =
    '<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.55;color:#202020;max-width:600px">' +
    '<p style="font-size:18px;font-weight:bold;color:#9F1239;margin:0 0 4px">Lịch dạy ' + dowOf(now) + ', ' + Utilities.formatDate(now, tz, 'dd/MM/yyyy') + '</p>' +
    '<p style="margin:0;color:#5e5254">' + (total ? 'Hôm nay Annie có ' + todayS.length + ' buổi dạy' + (todayT.length ? ' và ' + todayT.length + ' buổi học thử' : '') + '.' : 'Hôm nay Annie không có buổi dạy nào.') + '</p>' +
    block('Hôm nay', sessRows(todayS) + trialRows(todayT), 'Không có buổi học.') +
    block('Ngày mai, ' + dowOf(new Date(now.getTime() + 864e5)), sessRows(tomorrowS) + trialRows(tomorrowT), 'Không có buổi học.') +
    followHtml +
    (todo.length ? '<h3 style="margin:24px 0 6px;font-size:16px">Việc cần làm</h3><ul style="margin:0;padding-left:20px">' + todo.map(function (x) { return '<li>' + esc_(x) + '</li>'; }).join('') + '</ul>' : '') +
    (adminUrl ? '<p style="margin-top:24px"><a href="' + esc_(adminUrl) + '" style="background:#9F1239;color:#fff;padding:10px 18px;border-radius:999px;text-decoration:none;font-weight:bold">Mở trang quản trị</a></p>' : '') +
    '</div>';

  const to = prop_('NOTIFY_EMAIL') || CONFIG.DEFAULT_NOTIFY_EMAIL;
  MailApp.sendEmail({
    to: to,
    subject: (total ? '[' + total + ' buổi] ' : '') + 'Lịch dạy hôm nay ' + Utilities.formatDate(now, tz, 'dd/MM') + ' – ' + CONFIG.BRAND,
    htmlBody: html,
    name: CONFIG.BRAND,
  });
}

/* ============================== GIỚI THIỆU, CHĂM SÓC, GIA HẠN ============================== */

/** Mã giới thiệu cố định của học viên: HV-0003 → "hv0003" (link: website/?ref=hv0003) */
function refCodeOf_(studentId) {
  return String(studentId || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function studentByRef_(ref) {
  if (!ref) return null;
  try {
    return tableRead_('students').rows.filter(function (st) { return refCodeOf_(st.studentId) === ref; })[0] || null;
  } catch (err) {
    return null;
  }
}

/** Số liệu học tập của 1 học viên (dùng cho email tổng kết và gia hạn) */
function progressOf_(st, sessions) {
  const mine = sessions
    .filter(function (r) { return r.studentId === st.studentId && r.start instanceof Date && r.status !== 'CANCELLED'; })
    .sort(function (a, b) { return a.start - b.start; });
  const present = mine.filter(function (r) { return r.status === 'PRESENT'; });
  const absent = mine.filter(function (r) { return r.status === 'ABSENT'; }).length;
  const excused = mine.filter(function (r) { return r.status === 'EXCUSED'; }).length;
  const used = present.length + absent;
  const total = Number(st.totalSessions) || 0;
  const marked = present.length + absent + excused;
  const topics = [];
  present.forEach(function (r) { if (r.topic && topics.indexOf(r.topic) < 0) topics.push(String(r.topic)); });
  return {
    used: used,
    total: total,
    remaining: total ? Math.max(0, total - used) : 0,
    present: present.length,
    attendance: marked ? Math.round((present.length / marked) * 100) : null,
    topics: topics,
    next: mine.filter(function (r) { return r.status === 'SCHEDULED' && r.start.getTime() > Date.now(); })[0] || null,
  };
}

function progressHtml_(st, pg, renewal) {
  const li = function (k, v) { return '<li style="margin:4px 0"><b>' + k + ':</b> ' + v + '</li>'; };
  const zalo = prop_('ZALO_PHONE');
  const contact = zalo ? ' qua Zalo <a href="https://zalo.me/' + esc_(zalo) + '" style="color:#9F1239">' + esc_(zalo) + '</a>' : '';
  let body =
    '<p>Annie gửi bạn bản tổng kết quá trình học' + (st.course ? ' khóa <b>' + esc_(st.course) + '</b>' : '') + ':</p>' +
    '<ul style="padding-left:20px;margin:0">' +
    li('Đã học', pg.used + (pg.total ? '/' + pg.total : '') + ' buổi') +
    (pg.total ? li('Còn lại', pg.remaining + ' buổi') : '') +
    (pg.attendance !== null ? li('Chuyên cần', pg.attendance + '% số buổi có mặt') : '') +
    '</ul>';
  if (pg.topics.length) {
    body += '<p style="margin-top:18px"><b>Các chủ đề bạn đã học:</b></p><ul style="padding-left:20px;margin:0">' +
      pg.topics.slice(-20).map(function (t) { return '<li>' + esc_(t) + '</li>'; }).join('') + '</ul>';
  }
  if (renewal) {
    body += '<p style="margin-top:18px">Khóa học của bạn còn <b>' + pg.remaining + ' buổi</b>. Nếu bạn muốn học tiếp để giữ nhịp luyện nói, hãy nhắn Annie' + contact +
      ' để cùng chọn lộ trình và lịch cho giai đoạn tiếp theo trước khi khóa hiện tại kết thúc.</p>';
  } else {
    body += '<p style="margin-top:18px">Có câu hỏi về lộ trình, bạn cứ nhắn Annie' + contact + ' nhé.</p>';
  }
  body += '<p>Cảm ơn bạn đã học cùng Annie!</p>';
  return emailShell_('Chào ' + esc_(st.name) + ',', body);
}

/** Annie bấm gửi tổng kết tiến độ cho 1 học viên */
function adminSendProgress_(body) {
  const st = tableRead_('students').rows.filter(function (r) { return r.studentId === String(body.studentId || ''); })[0];
  if (!st) throw appError_('not_found', 'Không tìm thấy học viên.');
  if (!st.email) throw appError_('invalid', 'Học viên chưa có email. Thêm email trong mục Thông tin trước.');
  const pg = progressOf_(st, tableRead_('sessions').rows);
  const renewal = !!body.renewal;
  MailApp.sendEmail({
    to: st.email,
    subject: (renewal ? 'Tổng kết và lộ trình tiếp theo' : 'Tổng kết quá trình học') + ' – ' + CONFIG.BRAND,
    htmlBody: progressHtml_(st, pg, renewal),
    name: 'Coach Annie – ' + CONFIG.BRAND,
  });
  if (renewal) {
    withLock_(function () {
      const t = tableRead_('students');
      const rec = t.rows.filter(function (r) { return r.studentId === st.studentId; })[0];
      tableUpdate_('students', t, rec, { renewalSentAt: new Date() });
    });
  }
  return { ok: true, sentTo: st.email };
}

/** Chạy cùng email mỗi sáng: tự gửi tổng kết + mời gia hạn khi học viên còn ≤ 3 buổi (mỗi khóa 1 lần) */
function sendRenewalOffers_(students, sessions) {
  const sent = [];
  students.forEach(function (st) {
    if (st.status !== 'ACTIVE' || !st.email || st.renewalSentAt || !Number(st.totalSessions)) return;
    const pg = progressOf_(st, sessions);
    if (pg.remaining > 3 || pg.used === 0) return;
    try {
      adminSendProgress_({ studentId: st.studentId, renewal: true });
      sent.push(st.name);
    } catch (err) {
      logError_('renewalOffer', err);
    }
  });
  return sent;
}

/** Khách đã học thử nhưng chưa đóng học phí: cần Annie nhắn lại */
function trialFollowUps_(leads) {
  const now = Date.now();
  return leads
    .filter(function (l) {
      if (['PAID', 'NOT_INTERESTED'].indexOf(l.status) >= 0) return false;
      if (!(l.trialAt instanceof Date)) return false;
      const days = (now - l.trialAt.getTime()) / 864e5;
      return (l.status === 'TRIAL_COMPLETED' || l.status === 'TRIAL_BOOKED' || l.status === 'FOLLOW_UP') && days >= 1 && days <= 21;
    })
    .map(function (l) { return { lead: l, days: Math.floor((now - l.trialAt.getTime()) / 864e5) }; })
    .sort(function (a, b) { return a.days - b.days; });
}

/* ============================== ĐỒNG BỘ GOOGLE CALENDAR → TRANG QUẢN TRỊ ==============================
 * Annie thêm, dời hoặc xóa buổi học ngay trên Google Calendar → trang quản trị tự cập nhật.
 * - Sự kiện đã gắn với 1 buổi học: đổi giờ → buổi học đổi giờ; xóa → buổi học chuyển "Đã hủy".
 * - Sự kiện mới: gắn vào học viên nếu có link Meet riêng của học viên, hoặc tiêu đề có đúng họ tên học viên.
 * Chạy ngay khi lịch thay đổi (trigger của Google Calendar) và mỗi giờ một lần để dự phòng.
 */

function setCalendarSync_(on) {
  ScriptApp.getProjectTriggers().forEach(function (tr) {
    if (tr.getHandlerFunction() === 'calendarSync') ScriptApp.deleteTrigger(tr);
  });
  if (on) {
    const calId = CalendarApp.getDefaultCalendar().getId();
    ScriptApp.newTrigger('calendarSync').forUserCalendar(calId).onEventUpdated().create();
    ScriptApp.newTrigger('calendarSync').timeBased().everyHours(1).create();
    calendarSync_();
  }
  return digestStatus_();
}

function enableCalendarSync() {
  setCalendarSync_(true);
  uiAlert_('Đã bật. Thêm, dời hoặc xóa buổi học trên Google Calendar thì trang quản trị tự cập nhật sau vài giây.');
}

/** Hàm cho trigger */
function calendarSync() {
  calendarSync_();
}

function calendarSync_() {
  const summary = { linked: 0, moved: 0, cancelled: 0, created: 0 };
  if (typeof Calendar === 'undefined') return summary;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) return summary;
  try {
    const runAt = new Date();
    const last = prop_('CAL_LAST_SYNC');
    // Google chỉ cho xem thay đổi trong khoảng ~2–3 tuần gần nhất
    const floor = runAt.getTime() - 14 * 864e5;
    const updatedMin = new Date(Math.max(floor, last ? new Date(last).getTime() - 2 * 60000 : floor));
    const windowStart = runAt.getTime() - 30 * 864e5;

    const events = [];
    let pageToken;
    do {
      const res = Calendar.Events.list('primary', { updatedMin: updatedMin.toISOString(), showDeleted: true, singleEvents: true, maxResults: 250, pageToken: pageToken });
      (res.items || []).forEach(function (ev) { events.push(ev); });
      pageToken = res.nextPageToken;
    } while (pageToken);

    if (events.length) {
      const t = tableRead_('sessions');
      const byEvent = {};
      t.rows.forEach(function (r) { if (r.calendarEventId) byEvent[stripCalId_(r.calendarEventId)] = r; });
      const students = tableRead_('students').rows.filter(function (st) { return st.status !== 'DROPPED' && st.status !== 'COMPLETED'; });
      const trialIds = {};
      readLeads_(leadsSheet_()).forEach(function (l) { if (l.calendarEventId) trialIds[stripCalId_(l.calendarEventId)] = true; });

      events.forEach(function (ev) {
        const id = stripCalId_(ev.id);
        if (trialIds[id]) return;
        const sess = byEvent[id];
        if (ev.status === 'cancelled') {
          if (sess && sess.status === 'SCHEDULED') {
            tableUpdate_('sessions', t, sess, { status: 'CANCELLED', calendarEventId: '', updatedAt: new Date() });
            summary.cancelled++;
          }
          return;
        }
        if (!ev.start || !ev.start.dateTime) return; // bỏ sự kiện cả ngày
        const start = new Date(ev.start.dateTime);
        const end = ev.end && ev.end.dateTime ? new Date(ev.end.dateTime) : new Date(start.getTime() + 3600e3);
        const duration = Math.max(15, Math.min(240, Math.round((end - start) / 60000)));

        if (sess) {
          const changes = {};
          if (!(sess.start instanceof Date) || sess.start.getTime() !== start.getTime()) changes.start = start;
          if (Number(sess.duration) !== duration) changes.duration = duration;
          if (Object.keys(changes).length) {
            changes.updatedAt = new Date();
            tableUpdate_('sessions', t, sess, changes);
            summary.moved++;
          }
          return;
        }

        if (start.getTime() < windowStart) return;
        // Sự kiện do chính hệ thống tạo (đang chờ ghi mã sự kiện) thì không tạo trùng
        if (/Mã học viên: HV-/.test(String(ev.description || ''))) return;
        const st = matchStudent_(ev, students);
        if (!st) return;
        // Đã có buổi cùng giờ nhưng chưa gắn lịch → gắn vào
        const same = t.rows.filter(function (r) {
          return r.studentId === st.studentId && !r.calendarEventId && r.status !== 'CANCELLED' && r.start instanceof Date && Math.abs(r.start.getTime() - start.getTime()) < 6 * 3600e3 &&
            Utilities.formatDate(r.start, CONFIG.TZ, 'yyyy-MM-dd') === Utilities.formatDate(start, CONFIG.TZ, 'yyyy-MM-dd');
        })[0];
        if (same) {
          tableUpdate_('sessions', t, same, { calendarEventId: ev.id, start: start, duration: duration, updatedAt: new Date() });
          byEvent[id] = same;
          summary.linked++;
          return;
        }
        const now = new Date();
        const rec = tableAppend_('sessions', t, {
          sessionId: nextSeq_('SESSION_SEQ', 'B-', 6),
          studentId: st.studentId,
          studentName: st.name,
          start: start,
          duration: duration,
          status: 'SCHEDULED',
          calendarEventId: ev.id,
          createdAt: now,
          updatedAt: now,
        });
        byEvent[id] = rec;
        summary.created++;
      });
    }
    PropertiesService.getScriptProperties().setProperties({ CAL_LAST_SYNC: runAt.toISOString(), CAL_LAST_SYNC_AT: Utilities.formatDate(runAt, CONFIG.TZ, "yyyy-MM-dd'T'HH:mm:ss") });
    return summary;
  } finally {
    lock.releaseLock();
  }
}

/** Tìm học viên cho 1 sự kiện: link Meet riêng (chắc chắn nhất), rồi đến họ tên trong tiêu đề. */
function matchStudent_(ev, students) {
  const text = [ev.hangoutLink, ev.location, ev.description].filter(String).join(' ').toLowerCase();
  const byMeet = students.filter(function (st) {
    const code = String(st.meetLink || '').toLowerCase().match(/meet\.google\.com\/([a-z0-9-]+)/);
    return code && text.indexOf(code[1]) >= 0;
  });
  if (byMeet.length === 1) return byMeet[0];
  const title = ' ' + String(ev.summary || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ') + ' ';
  const byName = students
    .filter(function (st) {
      const n = String(st.name || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
      return n.length >= 2 && title.indexOf(' ' + n + ' ') >= 0;
    })
    .sort(function (a, b) { return String(b.name).length - String(a.name).length; });
  if (!byName.length) return null;
  // "Sơn Tùng IT" khớp cả "Sơn Tùng": lấy tên dài nhất; còn lại hai tên khác nhau cùng độ dài thì bỏ qua
  if (byName.length > 1 && String(byName[0].name).length === String(byName[1].name).length) return null;
  return byName[0];
}

/* ============================== ĐIỂM DANH TỰ ĐỘNG TỪ GOOGLE MEET ==============================
 * Tài khoản giáo viên gửi các phiên kết nối riêng lẻ qua MEET_SYNC_SECRET.
 * Chỉ điểm danh buổi học chính thức nếu nhận diện được phòng riêng duy nhất, giáo viên,
 * học viên (tên khớp hồ sơ) và có ít nhất 10 phút kết nối cùng nhau.
 * Dữ liệu không đủ: giữ nguyên trạng thái để kiểm tra thủ công.
 */
const MEET_MIN_MINUTES = 10;

function meetNameKey_(name) {
  return String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, ' ').trim();
}

function meetIntervals_(people, lo, hi) {
  const ranges = [];
  people.forEach(function (p) {
    (Array.isArray(p.intervals) ? p.intervals : []).forEach(function (x) {
      const a = Math.max(lo, Date.parse(x.start));
      const b = Math.min(hi, Date.parse(x.end));
      if (Number.isFinite(a) && Number.isFinite(b) && b > a) ranges.push([a, b]);
    });
  });
  ranges.sort(function (a, b) { return a[0] - b[0]; });
  const merged = [];
  ranges.forEach(function (r) {
    const last = merged[merged.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else merged.push(r.slice());
  });
  return merged;
}

function meetOverlapMs_(a, b) {
  let i = 0, j = 0, total = 0;
  while (i < a.length && j < b.length) {
    total += Math.max(0, Math.min(a[i][1], b[j][1]) - Math.max(a[i][0], b[j][0]));
    if (a[i][1] <= b[j][1]) i++; else j++;
  }
  return total;
}

function meetAttendance_(body) {
  const secret = prop_('MEET_SYNC_SECRET');
  if (!secret || String(body.secret || '') !== secret) throw appError_('forbidden', 'Sai mã đồng bộ Meet.');
  if (body.version !== 2) throw appError_('invalid', 'Cần cập nhật script Meet lên phiên bản 2.');
  const confs = Array.isArray(body.conferences) ? body.conferences : [];
  if (confs.length > 100) throw appError_('invalid', 'Tối đa 100 cuộc họp mỗi lần.');
  const out = { marked: 0, created: 0, noted: 0, skipped: 0, review: 0 };
  return withLock_(function () {
    const students = tableRead_('students').rows;
    const byCode = {};
    students.forEach(function (st) {
      const m = String(st.meetLink || '').toLowerCase().match(/meet\.google\.com\/([a-z]{3}-[a-z]{4}-[a-z]{3})/);
      if (m) (byCode[m[1]] || (byCode[m[1]] = [])).push(st);
    });
    const t = tableRead_('sessions');
    const seen = {};
    t.rows.forEach(function (r) { if (r.meetConference) seen[r.meetConference] = true; });
    const fmt = function (d) { return Utilities.formatDate(d, CONFIG.TZ, 'HH:mm'); };
    const day = function (d) { return Utilities.formatDate(d, CONFIG.TZ, 'yyyy-MM-dd'); };

    confs.forEach(function (c) {
      const code = String(c.code || '').toLowerCase();
      const matches = byCode[code] || [];
      const confId = String(c.id || '').slice(0, 120);
      if (!confId || seen[confId]) { out.skipped++; return; }
      if (matches.length > 1) { out.review++; return; }
      const cStart = new Date(c.start), cEnd = new Date(c.end);
      const lo = cStart.getTime(), hi = cEnd.getTime();
      if (!c.start || !c.end || !Number.isFinite(lo) || !Number.isFinite(hi) || hi <= lo) { out.review++; return; }

      const people = Array.isArray(c.participants) ? c.participants : [];
      const teachers = people.filter(function (p) { return p.teacher === true; });
      // Với link Meet mới: chỉ tự nhận diện nếu đúng một học viên đang học có lịch
      // chính thức giao với cuộc họp và tên hiển thị khớp duy nhất. Không tự tạo buổi ngoài lịch từ link lạ.
      let st = matches[0];
      if (!st) {
        const eligible = students.filter(function (student) {
          if (student.status !== 'ACTIVE' || !meetNameKey_(student.name)) return false;
          if (people.filter(function (p) { return p.teacher !== true && meetNameKey_(p.name) === meetNameKey_(student.name); }).length !== 1) return false;
          return t.rows.some(function (r) {
            if (r.studentId !== student.studentId || !(r.start instanceof Date) || (r.eventType && r.eventType !== 'lesson') || r.status !== 'SCHEDULED') return false;
            const a = r.start.getTime(), b = a + (Number(r.duration) || 60) * 60000;
            return a < hi && b > lo;
          });
        });
        if (eligible.length !== 1) { out.review++; return; }
        st = eligible[0];
      }
      const peers = people.filter(function (p) { return p.teacher !== true && meetNameKey_(p.name) === meetNameKey_(st.name); });
      const teacherRanges = meetIntervals_(teachers, lo, hi);
      // Nếu nhiều người có cùng tên thì không tự nhận diện.
      const peerRanges = peers.length === 1 ? meetIntervals_(peers, lo, hi) : [];
      const ms = meetOverlapMs_(teacherRanges, peerRanges);
      const minutes = Math.floor(ms / 60000);
      const happened = !!teacherRanges.length && peers.length === 1 && ms >= MEET_MIN_MINUTES * 60000;
      const reason = !teacherRanges.length ? 'chưa xác định giáo viên' : peers.length !== 1 ? 'tên học viên chưa khớp duy nhất' : !happened ? 'chưa đủ thời lượng' : '';
      const log = 'Meet ' + fmt(cStart) + '–' + fmt(cEnd) + ' · học cùng giáo viên ' + minutes + ' phút' + (reason ? ' · Cần kiểm tra: ' + reason : '');

      // Không dùng lịch test/học thử để trừ buổi của khóa học.
      // Xét cả buổi đã điểm danh để tránh tạo trùng khi cuộc họp bị tách.
      const candidates = t.rows
        .filter(function (r) { return r.studentId === st.studentId && r.start instanceof Date && (!r.eventType || r.eventType === 'lesson'); })
        .map(function (r) { return { r: r, gap: Math.abs(r.start.getTime() - lo) }; })
        .filter(function (x) {
          const a = x.r.start.getTime(), b = a + (Number(x.r.duration) || 60) * 60000;
          return x.gap <= 90 * 60000 && a < hi && b > lo;
        })
        .sort(function (a, b) { return a.gap - b.gap; });
      const cand = candidates[0];
      if (candidates.length > 1 && candidates[1].gap - cand.gap < 15 * 60000) { out.review++; return; }
      const now = new Date();
      if (cand) {
        if (cand.r.meetConference || cand.r.status !== 'SCHEDULED') { out.skipped++; return; }
        const changes = { meetLog: log, meetMinutes: minutes, updatedAt: now };
        if (happened) { changes.status = 'PRESENT'; changes.meetConference = confId; }
        tableUpdate_('sessions', t, cand.r, changes);
        if (happened) {
          seen[confId] = true;
          out.marked++;
          try { colorCalendarEvent_(cand.r); } catch (err) { logError_('meetCalendarColor', err); }
        } else { out.noted++; out.review++; }
      } else if (happened && matches.length === 1 && st.status === 'ACTIVE') {
        // Không tự thêm nếu đã có buổi cùng ngày, hoặc có lịch khác trùng giờ.
        const conflict = t.rows.some(function (r) {
          if (!(r.start instanceof Date) || r.status === 'CANCELLED') return false;
          const a = r.start.getTime(), b = a + (Number(r.duration) || 60) * 60000;
          return (r.studentId === st.studentId && day(r.start) === day(cStart)) || (a < hi && b > lo);
        });
        if (conflict) { out.review++; return; }
        tableAppend_('sessions', t, {
          sessionId: nextSeq_('SESSION_SEQ', 'B-', 6), studentId: st.studentId, studentName: st.name,
          start: cStart, duration: Math.max(15, Math.min(240, minutes)), status: 'PRESENT', eventType: 'lesson',
          makeup: 'Có', meetMinutes: minutes, meetLog: log + ' · tự thêm vì không có buổi trong lịch',
          meetConference: confId, createdAt: now, updatedAt: now,
        });
        seen[confId] = true;
        out.created++;
      } else { out.review++; }
    });
    const props = PropertiesService.getScriptProperties();
    props.setProperty('MEET_LAST_SYNC_AT', Utilities.formatDate(new Date(), CONFIG.TZ, "yyyy-MM-dd'T'HH:mm:ss"));
    // Heartbeat cả khi không có cuộc họp mới; không xóa báo cáo gần nhất có dữ liệu.
    if (confs.length) props.setProperty('MEET_LAST_SYNC_SUMMARY', JSON.stringify(out));
    return Object.assign({ ok: true }, out);
  });
}

/* ============================== MENU TRONG GOOGLE SHEET ============================== */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Fluent with Annie')
    .addItem('1. Cài đặt lần đầu', 'setup')
    .addItem('2. Đặt / đổi mật khẩu admin', 'setAdminPassword')
    .addItem('3. Gửi email thử cho Annie', 'sendTestEmail')
    .addItem('4. Cập nhật dữ liệu từ file quản lý cũ', 'importLegacyStudents')
    .addItem('5. Đưa các buổi học sắp tới lên Google Calendar', 'syncCalendar')
    .addItem('6. Bật email lịch dạy mỗi sáng', 'enableDailyDigest')
    .addItem('7. Gửi thử email lịch dạy hôm nay', 'sendDailyDigest')
    .addItem('8. Cập nhật link Meet lên Google Calendar', 'refreshMeetLinks')
    .addItem('9. Bật email nhắc học viên trước 30 phút', 'enableStudentReminders')
    .addItem('10. Bật đồng bộ Google Calendar → trang quản trị', 'enableCalendarSync')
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

  setupCrm_();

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
