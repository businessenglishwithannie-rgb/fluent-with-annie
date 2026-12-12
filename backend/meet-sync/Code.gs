/**
 * FLUENT WITH ANNIE – ĐIỂM DANH TỰ ĐỘNG TỪ GOOGLE MEET
 * ----------------------------------------------------
 * Chạy trên tài khoản SỞ HỮU các phòng Meet riêng của học viên (hungthai0408@gmail.com),
 * gắn với dự án Google Cloud "Fluent Annie Meet" (đã bật Google Meet REST API).
 *
 * 15 phút một lần: đọc các cuộc họp Meet đã kết thúc trong 36 giờ gần nhất, lấy danh sách người tham gia
 * (tên, giờ vào, giờ ra) rồi gửi sang máy chủ của web. Máy chủ tự khớp phòng Meet → học viên → buổi học
 * và đối chiếu thời gian học viên học cùng giáo viên theo từng phiên kết nối.
 * MEET_TEACHER_USER phải là ID Google Meet của chính tài khoản giáo viên (users/...).
 *
 * Cần Script property MEET_SYNC_SECRET giống hệt bên máy chủ web (không ghi mã này vào code).
 */
const WEB_API = 'https://script.google.com/macros/s/AKfycbxKTOTZXqd_yrx2t_hmgl_HLfv5SSYqA0w49Jnsc9X95_LArL9rIuYoYbOT7PGSLHFqmg/exec';
const MEET = 'https://meet.googleapis.com/v2/';
const LOOKBACK_HOURS = 36;

function meetGet_(path) {
  const res = UrlFetchApp.fetch(MEET + path, {
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
    muteHttpExceptions: true,
  });
  const code = res.getResponseCode();
  if (code !== 200) throw new Error('Meet API ' + code + ': ' + res.getContentText().slice(0, 300));
  return JSON.parse(res.getContentText());
}

function listAll_(path, key) {
  const out = [];
  let token = '';
  for (let i = 0; i < 20; i++) {
    const sep = path.indexOf('?') >= 0 ? '&' : '?';
    const r = meetGet_(path + sep + 'pageSize=100' + (token ? '&pageToken=' + encodeURIComponent(token) : ''));
    (r[key] || []).forEach(function (x) { out.push(x); });
    token = r.nextPageToken;
    if (!token) return out;
  }
  throw new Error('Meet API: vượt giới hạn phân trang; chưa đánh dấu đã gửi.');
}

function syncMeet() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return 'Đang có một lần đồng bộ khác.';
  try { return syncMeetLocked_(); } finally { lock.releaseLock(); }
}

function syncMeetLocked_() {
  const props = PropertiesService.getScriptProperties();
  const secret = props.getProperty('MEET_SYNC_SECRET');
  if (!secret) throw new Error('Thiếu Script property MEET_SYNC_SECRET');
  const teacher = String(props.getProperty('MEET_TEACHER_USER') || '').trim();
  if (!/^users\/[^/]+$/.test(teacher)) throw new Error('Cần cấu hình MEET_TEACHER_USER (users/...) trước khi điểm danh tự động.');
  const sent = JSON.parse(props.getProperty('SENT') || '{}');
  const cache = CacheService.getScriptCache();
  const since = new Date(Date.now() - LOOKBACK_HOURS * 3600e3).toISOString();
  const records = listAll_('conferenceRecords?filter=' + encodeURIComponent('start_time>="' + since + '"'), 'conferenceRecords');

  const conferences = [];
  records.forEach(function (rec) {
    if (!rec.endTime || sent[rec.name] || conferences.length >= 100 || Date.now() - Date.parse(rec.endTime) < 120000) return; // đợi dữ liệu ổn định sau khi kết thúc
    let code = cache.get(rec.space);
    if (!code) {
      code = meetGet_(rec.space).meetingCode || '';
      cache.put(rec.space, code, 21600);
    }
    const people = listAll_(rec.name + '/participants', 'participants').map(function (p) {
      const u = p.signedinUser || p.anonymousUser || p.phoneUser || {};
      const sessions = listAll_(p.name + '/participantSessions', 'participantSessions');
      return { name: u.displayName || 'Khách', teacher: !!p.signedinUser && p.signedinUser.user === teacher,
        intervals: sessions.map(function (x) { return { start: x.startTime, end: x.endTime }; }) };
    });
    conferences.push({ id: rec.name, code: code, start: rec.startTime, end: rec.endTime, participants: people });
  });
  const res = UrlFetchApp.fetch(WEB_API, {
    method: 'post',
    contentType: 'text/plain;charset=utf-8',
    payload: JSON.stringify({ action: 'meetAttendance', version: 2, secret: secret, conferences: conferences }),
    muteHttpExceptions: true,
    followRedirects: true,
  });
  const body = JSON.parse(res.getContentText());
  if (!body.ok) throw new Error('Máy chủ web từ chối: ' + res.getContentText().slice(0, 300));
  const now = Date.now();
  conferences.forEach(function (c) { sent[c.id] = now; });
  Object.keys(sent).forEach(function (k) { if (now - sent[k] > 4 * 864e5) delete sent[k]; });
  props.setProperty('SENT', JSON.stringify(sent));
  const msg = 'Đã gửi ' + conferences.length + ' cuộc họp: ' + JSON.stringify(body);
  Logger.log(msg);
  return msg;
}

/** Chạy 1 lần để bật lịch tự động 15 phút/lần */
function installTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'syncMeet') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('syncMeet').timeBased().everyMinutes(15).create();
  Logger.log('Đã bật: 15 phút/lần.');
}

/** Chạy thủ công bằng đúng tài khoản giáo viên, sau một cuộc họp thử.
 * Trong nhật ký, xác định chính xác dòng tên của giáo viên và lưu users/... vào Script properties.
 * Không gửi nhật ký này ra ngoài dự án. */
function listRecentMeetUsersForSetup() {
  const since = new Date(Date.now() - 24 * 3600e3).toISOString();
  const records = listAll_('conferenceRecords?filter=' + encodeURIComponent('start_time>="' + since + '"'), 'conferenceRecords');
  records.filter(function (r) { return !!r.endTime; }).slice(0, 5).forEach(function (r) {
    listAll_(r.name + '/participants', 'participants').forEach(function (p) {
      if (p.signedinUser) Logger.log('%s — %s', p.signedinUser.displayName, p.signedinUser.user);
    });
  });
}
