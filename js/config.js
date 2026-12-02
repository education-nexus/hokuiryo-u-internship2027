/* =========================================================
 * インターンシップ募集HP 設定ファイル（5パターン共通）
 * 公開前に ★ の項目を書き換えてください。
 * ========================================================= */
window.INTERN_CONFIG = {
  // ★ Google Apps Script（ウェブアプリ）のURL。空のままだとデモ数値を表示します。
  API_URL: 'https://script.google.com/macros/s/AKfycbw5D2YyUDBvbqkEzD82xlZic_tKi-GobTs7bIFakNXoHdgzGF8UppbpqLD9AEW6BrJEUg/exec',

  // 申込状況の自動更新間隔（秒）
  REFRESH_SEC: 60,

  // ★ 受付期間（日本時間）。期間外は申込ボタンが押せなくなります。
  //    GAS（gas/Code.gs）の OPEN_AT / CLOSE_AT とそろえてください。
  OPEN_AT:  '2027-01-01T00:00:00+09:00',
  CLOSE_AT: '2027-02-28T23:59:59+09:00',

  // ★ GoogleフォームのURL
  FORMS: {
    apply:   'https://docs.google.com/forms/d/e/1FAIpQLSfuQUe360ZvFmj7lP0C3tqUGIbIsjCjxiva8ZDwzYHHPKzcIA/viewform', // 参加申込
    reason:  'https://docs.google.com/forms/d/e/1FAIpQLSeoJPH0RJxRIyevqvYqDcNblU8Pn_b9rZDrdkIE22PKo6i9vQ/viewform', // 志望理由書
    consent: 'https://docs.google.com/forms/d/e/1FAIpQLSeFRGvE9al9qn4O-aYvNsogKdYV4zsjLR1stGNPNOZjUJPEQw/viewform'  // 写真・動画掲載承諾確認
  },

  // ★ ダウンロード用ファイル（Googleドライブの共有リンクをそのまま貼り付け）
  //    ドライブでファイルを右クリック →「共有」→ 一般的なアクセスを
  //    「リンクを知っている全員（閲覧者）」にしてから「リンクをコピー」してください。
  DOWNLOADS: {
    form1: '' // 参加申込兼承諾書（様式１）
  },

  // コースと定員（key は GAS 側の集計キーと一致させる）
  //   → コースごとに定員に達すると、そのコースだけ「受付終了」になります
  COURSES: [
    { key: 'pharmacist', name: '薬剤師',             capacity: 40 },
    { key: 'rehab',      name: 'リハビリテーション専門職', capacity: 15 },
    { key: 'dentist',    name: '歯科医師',           capacity: 30 }
  ],

  // 全体の定員。null ならコース定員の合計（85名）。
  //   コース合計より少ない人数で全体を締め切りたい場合は数値を入れてください（例：80）
  TOTAL_CAPACITY: null,

  // 定員に対してこの割合を超えたら「残りわずか」表示
  NEARLY_FULL_RATIO: 0.8,

  // ★ 締切時のメッセージ（{date} は「2/28」のような締切日・定員到達日に置き換わります）
  MESSAGES: {
    closedTitle:  '応募を締め切らせていただきます',
    closedBody:   'たくさんのご応募をありがとうございました（{date}現在）',
    courseClosed: '{courses}は定員に達したため、応募を締め切らせていただきます（{date}現在）。その他のコースは引き続き受付中です。'
  },

  // API_URL が空のときに表示するデモ数値
  DEMO: { pharmacist: 28, rehab: 9, dentist: 17 }
};
