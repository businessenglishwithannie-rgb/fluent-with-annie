/**
 * FLUENT WITH ANNIE – ĐIỂM DANH TỰ ĐỘNG TỪ GOOGLE MEET
 * ----------------------------------------------------
 * Chạy trên tài khoản SỞ HỮU các phòng Meet riêng của học viên (hungthai0408@gmail.com),
 * gắn với dự án Google Cloud "Fluent Annie Meet" (đã bật Google Meet REST API).
 *
 * 15 phút một lần: đọc các cuộc họp Meet đã kết thúc trong 36 giờ gần nhất, lấy danh sách người tham gia
 * (tên, giờ vào, giờ ra) rồi gửi sang máy chủ của web. Máy chủ tự khớp phòng Meet → học viên → buổi học
 * và ghi "Có mặt" khi phòng có từ 2 người trở lên, mỗi người ở lại ít nhất 10 phút.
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
    if (!token) break;
  }
  return out;
}

function syncMeet() {
  const props = PropertiesService.getScriptProperties();
  const secret = props.getProperty('MEET_SYNC_SECRET');
  if (!secret) throw new Error('Thiếu Script property MEET_SYNC_SECRET');
  const sent = JSON.parse(props.getProperty('SENT') || '{}');
  const cache = CacheService.getScriptCache();
  const since = new Date(Date.now() - LOOKBACK_HOURS * 3600e3).toISOString();
  const records = listAll_('conferenceRecords?filter=' + encodeURIComponent('start_time>="' + since + '"'), 'conferenceRecords');

  const conferences = [];
  records.forEach(function (rec) {
    if (!rec.endTime || sent[rec.name]) return; // đang họp thì đợi kết thúc
    let code = cache.get(rec.space);
    if (!code) {
      code = meetGet_(rec.space).meetingCode || '';
      cache.put(rec.space, code, 21600);
    }
    const people = listAll_(rec.name + '/participants', 'participants').map(function (p) {
      const u = p.signedinUser || p.anonymousUser || p.phoneUser || {};
      return { name: u.displayName || 'Khách', start: p.earliestStartTime, end: p.latestEndTime || rec.endTime };
    });
    conferences.push({ id: rec.name, code: code, start: rec.startTime, end: rec.endTime, participants: people });
  });
  if (!conferences.length) return 'Không có cuộc họp mới.';

  const res = UrlFetchApp.fetch(WEB_API, {
    method: 'post',
    contentType: 'text/plain;charset=utf-8',
    payload: JSON.stringify({ action: 'meetAttendance', secret: secret, conferences: conferences }),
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
