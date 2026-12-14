import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { detectSource, translateBatch, translateText } from './translation';

export const LANGUAGES = [
  { code: 'vi', label: 'Tiếng Việt' },
  { code: 'en', label: 'English' },
  { code: 'ja', label: '日本語' },
  { code: 'ko', label: '한국어' },
  { code: 'zh-CN', label: '简体中文' }
];

const STORAGE_KEY = 'cgc-language';

const translations = {
  vi: {
    'brand.tagline': 'Chọn đúng hướng, bước đúng đường.',
    'nav.chat': 'Chat',
    'nav.explore': 'Khám phá',
    'nav.analytics': 'Phân tích',
    'nav.admin': 'Quản trị',
    'nav.design': 'Giao diện',
    'nav.light': 'Sáng',
    'nav.dark': 'Tối',
    'nav.loginRegister': 'Đăng nhập / Tạo tài khoản',
    'nav.logout': 'Đăng xuất',
    'nav.language': 'Ngôn ngữ',
    'app.skip': 'Bỏ qua đến nội dung chính',
    'app.needLogin': 'Bạn cần đăng nhập để bắt đầu chat và lưu hồ sơ/lịch sử hội thoại. Đi tới Đăng nhập/Đăng ký để tiếp tục.',
  'auth.loginSuccess': 'Đăng nhập thành công!',
  'auth.registerSuccess': 'Đăng ký tài khoản thành công!',
    'app.resources': 'Tài nguyên',
    'app.chat': 'Chat',
    'app.explore': 'Khám phá',
    'app.sourceCode': 'Mã nguồn',
    'app.legal': 'Pháp lý',
    'app.privacy': 'Chính sách Quyền riêng tư',
    'app.terms': 'Điều khoản Dịch vụ',
    'app.cookies': 'Chính sách Cookie',
    'app.rights': 'Career Guidance Chatbot (CGC) · Bảo lưu mọi quyền.',
    'app.githubRepo': 'Kho GitHub',
    'auth.login': 'Đăng nhập',
    'auth.register': 'Tạo tài khoản',
    'auth.emailOrUsername': 'Email hoặc Username',
    'auth.email': 'Email',
    'auth.usernameOptional': 'Username (tùy chọn)',
    'auth.usernamePlaceholder': 'Để trống sẽ dùng email làm username',
    'auth.emailPlaceholder': 'Nhập email',
    'auth.identifierPlaceholder': 'Nhập email hoặc username',
    'auth.password': 'Mật khẩu',
    'auth.retypePassword': 'Nhập lại mật khẩu',
    'auth.showPassword': 'Hiện mật khẩu',
    'auth.hidePassword': 'Ẩn mật khẩu',
    'auth.userType': 'Loại tài khoản',
    'auth.highSchool': 'Học sinh',
    'auth.university': 'Sinh viên',
    'auth.professional': 'Người đi làm',
    'auth.adminFixed': 'Tài khoản admin là cố định.',
    'auth.offlineDemo': 'Đang chạy chế độ demo offline. Tài khoản được lưu cục bộ trên trình duyệt.',
    'auth.loggedIn': 'Bạn đã đăng nhập',
    'auth.backToChat': 'Quay lại Chat',
    'auth.processing': 'Đang xử lý...',
    'auth.loginFailed': 'Đăng nhập thất bại',
    'auth.registerFailed': 'Đăng ký thất bại',
    'auth.emailRequired': 'Email là bắt buộc',
    'auth.emailSpace': 'Email không được chứa khoảng trắng',
    'auth.emailLong': 'Email quá dài',
    'auth.emailInvalid': 'Email chưa đúng định dạng',
    'auth.emailValid': 'Email hợp lệ',
    'auth.passwordRequired': 'Mật khẩu là bắt buộc',
    'auth.passwordWeak': 'Mật khẩu chưa đủ mạnh',
    'auth.passwordMismatch': 'Mật khẩu nhập lại không khớp',
    'auth.passwordMatch': 'Mật khẩu nhập lại khớp',
    'auth.strength': 'Độ mạnh mật khẩu',
    'auth.weak': 'Yếu',
    'auth.medium': 'Trung bình',
    'auth.strong': 'Mạnh',
    'auth.criteria.length8': 'Ít nhất 8 ký tự',
    'auth.criteria.lower': 'Có chữ thường (a-z)',
    'auth.criteria.upper': 'Có chữ hoa (A-Z)',
    'auth.criteria.digit': 'Có chữ số (0-9)',
    'auth.criteria.symbol': 'Có ký tự đặc biệt (!@#$...)',
    'auth.criteria.noSpace': 'Không chứa khoảng trắng',
    'auth.loginError': 'Đăng nhập thất bại. Vui lòng thử lại.',
    'auth.accountExists': 'Tài khoản đã tồn tại',
    'chat.title': 'Chat tư vấn nghề nghiệp',
    'chat.student': 'Học sinh',
    'chat.university': 'Sinh viên',
    'chat.professional': 'Chuyển nghề',
    'chat.newChat': 'Tạo chat mới',
    'chat.profile': 'Hồ sơ cá nhân',
    'chat.history': 'Lịch sử hội đáp',
    'chat.deleteAll': 'Xóa tất cả',
    'chat.noHistory': 'Chưa có hội đáp.',
    'chat.loginPrompt': 'Đăng ký/đăng nhập để bắt đầu chat và lưu lịch sử',
    'chat.loginNow': 'Đăng nhập ngay',
    'chat.messagesCount': '{count} tin',
    'chat.renamePlaceholder': 'Nhập tên cuộc trò chuyện',
    'chat.save': 'Lưu',
    'chat.cancel': 'Hủy',
    'chat.rename': 'Đổi tên',
    'chat.deleteChat': 'Xóa chat',
    'chat.chartTitle': 'Nghề nghiệp phù hợp với bạn',
    'chat.noChartData': 'Chưa có dữ liệu để hiển thị biểu đồ.',
    'chat.bestMatch': 'Nghề phù hợp nhất',
    'chat.noSuggestions': 'Chưa có gợi ý. Hãy trả lời vài câu hỏi.',
    'chat.showingTop': 'Đang hiển thị {count} nghề phù hợp nhất.',
    'chat.adminEditor': 'Admin Editor',
    'chat.adminEditorDesc': 'Cập nhật kịch bản, nodes, edges',
    'chat.openScenarioEditor': 'Mở Scenario Editor',
    'chat.adminOnly': 'Chỉ dành cho tài khoản admin.',
    'chat.needLogin': 'Bạn cần đăng nhập để bắt đầu chat và lưu lịch sử/hồ sơ.',
    'chat.fillProfile': 'Vui lòng điền hồ sơ bên trái để bắt đầu...',
    'chat.locked': "Chat đã khóa. Nhấn 'Chưa hài lòng? Hỏi tiếp' để mở lại.",
    'chat.typeMessage': 'Nhập tin nhắn...',
    'chat.loginToStart': 'Vui lòng đăng nhập để bắt đầu chat...',
    'chat.loadHistoryFailed': 'Không thể tải lịch sử',
    'chat.configApi': 'Không kết nối được máy chủ. Vui lòng cấu hình API backend.',
    'chat.hello': 'Xin chào {name}!',
    'chat.helloGuest': 'Xin chào bạn!',
    'chat.needLoginSave': 'Bạn cần đăng nhập để lưu hồ sơ.',
    'chat.saveFailed': 'Không thể lưu hồ sơ.',
    'chatWindow.hint': 'Bạn có thể nhập "hello" hoặc bất kỳ tin nhắn nào để bắt đầu. Mình sẽ chủ động hỏi các câu ngắn gọn để tư vấn nghề nghiệp phù hợp nhất với bạn.',
    'chatWindow.hintEmpty': 'Nhập "hello" hoặc gửi tin nhắn đầu tiên để bắt đầu tư vấn.',
    'chatWindow.suggestions': 'Gợi ý:',
    'chatWindow.suggestionsAnswer': 'Gợi ý câu trả lời:',
    'chatWindow.suggestionsQuestion': 'Gợi ý câu hỏi tiếp theo:',
    'chatWindow.followUp': 'Chưa hài lòng? Hỏi tiếp',
    'chatWindow.inputLabel': 'Nhập tin nhắn',
    'chatWindow.send': 'Gửi',
    'chatWindow.hintStart': 'Gợi ý: bắt đầu bằng 1-2 câu về mục tiêu/điểm mạnh của bạn (hoặc chỉ cần nhập "hello").',
    'profile.group': 'Nhóm người dùng',
    'profile.selectGroup': 'Chọn nhóm người dùng',
    'profile.highSchool': 'Học sinh',
    'profile.university': 'Sinh viên',
    'profile.professional': 'Đi làm / Chuyển nghề',
    'profile.currentGrade': 'Lớp hiện tại',
    'profile.universityYear': 'Sinh viên năm mấy',
    'profile.gradePlaceholder': 'Nhập lớp hiện tại',
    'profile.yearPlaceholder': 'Nhập năm học',
    'profile.workYears': 'Năm kinh nghiệm',
    'profile.workYearsPlaceholder': 'Nhập số năm',
    'profile.workStyle': 'Phong cách làm việc',
    'profile.save': 'Lưu hồ sơ',
    'profile.clear': 'Xóa hồ sơ & Chat',
    'profile.loginToSave': 'Đăng nhập để lưu hồ sơ',
    'profile.loginBeforeSave': 'Vui lòng đăng nhập trước khi lưu hồ sơ để bắt đầu chat.',
    'profile.unsaved': 'Hãy lưu hồ sơ để áp dụng thay đổi',
    'result.matchProbability': 'Độ phù hợp',
    'result.chartLabel': 'Biểu đồ tròn {percent}%',
    'splash.loading': 'Đang khởi động...',
    'splash.skip': 'Bỏ qua',
    'chat.translating': 'Đang dịch...',
    'explore.title': 'Khám phá Nghề Nghiệp',
    'explore.subtitle': 'Khám phá kho dữ liệu nghề nghiệp',
    'explore.searchPlaceholder': 'Tìm nghề nghiệp...',
    'explore.allCategories': 'Tất cả nhóm ngành',
    'explore.allTags': 'Tất cả tag',
    'explore.emptyCategory': 'Hiện chưa có dữ liệu nghề nghiệp cho nhóm ngành này. Vui lòng chọn nhóm ngành khác để khám phá thêm!',
    'explore.noData': 'Chưa có dữ liệu nghề nghiệp.',
    'explore.loadError': 'Lỗi tải dữ liệu: {message}',
    'explore.loading': 'Đang tải...',
    'explore.loadMore': 'Tải thêm'
  },
  en: {
    'brand.tagline': 'Choose the right direction, take the right path.',
    'nav.chat': 'Chat',
    'nav.explore': 'Explore',
    'nav.analytics': 'Analytics',
    'nav.admin': 'Admin',
    'nav.design': 'Design',
    'nav.light': 'Light',
    'nav.dark': 'Dark',
    'nav.loginRegister': 'Login / Register',
    'nav.logout': 'Logout',
    'nav.language': 'Language',
    'app.skip': 'Skip to main content',
    'app.needLogin': 'You need to log in to start chatting and save your profile/conversation history. Go to Login/Register to continue.',
  'auth.loginSuccess': 'Login successful!',
  'auth.registerSuccess': 'Account registered successfully!',
    'app.resources': 'Resources',
    'app.chat': 'Chat',
    'app.explore': 'Explore',
    'app.sourceCode': 'Source code',
    'app.legal': 'Legal',
    'app.privacy': 'Privacy policy',
    'app.terms': 'Terms of service',
    'app.cookies': 'Cookie policy',
    'app.rights': 'Career Guidance Chatbot (CGC) · All rights reserved.',
    'app.githubRepo': 'GitHub Repo',
    'auth.login': 'Login',
    'auth.register': 'Create account',
    'auth.emailOrUsername': 'Email or Username',
    'auth.email': 'Email',
    'auth.usernameOptional': 'Username (optional)',
    'auth.usernamePlaceholder': 'Leave empty to use email as username',
    'auth.emailPlaceholder': 'Enter email',
    'auth.identifierPlaceholder': 'Enter email or username',
    'auth.password': 'Password',
    'auth.retypePassword': 'Re-enter password',
    'auth.showPassword': 'Show password',
    'auth.hidePassword': 'Hide password',
    'auth.userType': 'Account type',
    'auth.highSchool': 'High school student',
    'auth.university': 'University student',
    'auth.professional': 'Working professional',
    'auth.adminFixed': 'The admin account is fixed.',
    'auth.offlineDemo': 'Offline demo mode. Accounts are stored locally in the browser.',
    'auth.loggedIn': 'You are logged in',
    'auth.backToChat': 'Back to Chat',
    'auth.processing': 'Processing...',
    'auth.loginFailed': 'Login failed',
    'auth.registerFailed': 'Registration failed',
    'auth.emailRequired': 'Email is required',
    'auth.emailSpace': 'Email must not contain spaces',
    'auth.emailLong': 'Email is too long',
    'auth.emailInvalid': 'Invalid email format',
    'auth.emailValid': 'Valid email',
    'auth.passwordRequired': 'Password is required',
    'auth.passwordWeak': 'Password is not strong enough',
    'auth.passwordMismatch': 'Passwords do not match',
    'auth.passwordMatch': 'Passwords match',
    'auth.strength': 'Password strength',
    'auth.weak': 'Weak',
    'auth.medium': 'Medium',
    'auth.strong': 'Strong',
    'auth.criteria.length8': 'At least 8 characters',
    'auth.criteria.lower': 'Contains a lowercase letter (a-z)',
    'auth.criteria.upper': 'Contains an uppercase letter (A-Z)',
    'auth.criteria.digit': 'Contains a number (0-9)',
    'auth.criteria.symbol': 'Contains a special character (!@#$...)',
    'auth.criteria.noSpace': 'No spaces',
    'auth.loginError': 'Login failed. Please try again.',
    'auth.accountExists': 'Account already exists',
    'chat.title': 'Career guidance chat',
    'chat.student': 'High school student',
    'chat.university': 'University student',
    'chat.professional': 'Career switcher',
    'chat.newChat': 'New chat',
    'chat.profile': 'Personal profile',
    'chat.history': 'Conversation history',
    'chat.deleteAll': 'Delete all',
    'chat.noHistory': 'No conversations yet.',
    'chat.loginPrompt': 'Register/login to start chatting and save history',
    'chat.loginNow': 'Login now',
    'chat.messagesCount': '{count} messages',
    'chat.renamePlaceholder': 'Enter conversation name',
    'chat.save': 'Save',
    'chat.cancel': 'Cancel',
    'chat.rename': 'Rename',
    'chat.deleteChat': 'Delete chat',
    'chat.chartTitle': 'Careers best matched to you',
    'chat.noChartData': 'No data yet to display the chart.',
    'chat.bestMatch': 'Best-match career',
    'chat.noSuggestions': 'No suggestions yet. Answer a few questions.',
    'chat.showingTop': 'Showing {count} best-matched careers.',
    'chat.adminEditor': 'Admin Editor',
    'chat.adminEditorDesc': 'Update scenarios, nodes and edges',
    'chat.openScenarioEditor': 'Open Scenario Editor',
    'chat.adminOnly': 'Admin accounts only.',
    'chat.needLogin': 'You need to log in to start chatting and save history/profile.',
    'chat.fillProfile': 'Please fill in the profile on the left to start...',
    'chat.locked': "Chat is locked. Press 'Not satisfied? Ask more' to unlock.",
    'chat.typeMessage': 'Type a message...',
    'chat.loginToStart': 'Please log in to start chatting...',
    'chat.loadHistoryFailed': 'Could not load history',
    'chat.configApi': 'Cannot connect to the server. Please configure the backend API.',
    'chat.hello': 'Hello {name}!',
    'chat.helloGuest': 'Hello there!',
    'chat.needLoginSave': 'You need to log in to save your profile.',
    'chat.saveFailed': 'Could not save profile.',
    'chatWindow.hint': 'You can type "hello" or any message to start. I will proactively ask short questions to advise the best-fit careers for you.',
    'chatWindow.hintEmpty': 'Type "hello" or send the first message to start.',
    'chatWindow.suggestions': 'Suggestions:',
    'chatWindow.suggestionsAnswer': 'Suggested answers:',
    'chatWindow.suggestionsQuestion': 'Suggested next questions:',
    'chatWindow.followUp': 'Not satisfied? Ask more',
    'chatWindow.inputLabel': 'Type a message',
    'chatWindow.send': 'Send',
    'chatWindow.hintStart': 'Tip: start with 1-2 sentences about your goals/strengths (or just type "hello").',
    'profile.group': 'User group',
    'profile.selectGroup': 'Select user group',
    'profile.highSchool': 'High school student',
    'profile.university': 'University student',
    'profile.professional': 'Working / Career switcher',
    'profile.currentGrade': 'Current grade',
    'profile.universityYear': 'University year',
    'profile.gradePlaceholder': 'Enter current grade',
    'profile.yearPlaceholder': 'Enter academic year',
    'profile.workYears': 'Years of experience',
    'profile.workYearsPlaceholder': 'Enter years',
    'profile.workStyle': 'Work style',
    'profile.save': 'Save profile',
    'profile.clear': 'Clear profile & Chat',
    'profile.loginToSave': 'Log in to save profile',
    'profile.loginBeforeSave': 'Please log in before saving your profile to start chatting.',
    'profile.unsaved': 'Save your profile to apply changes',
    'result.matchProbability': 'Match suitability',
    'result.chartLabel': 'Donut chart {percent}%',
    'splash.loading': 'Starting...',
    'splash.skip': 'Skip',
    'chat.translating': 'Translating...',
    'explore.title': 'Explore Careers',
    'explore.subtitle': 'Browse the career database',
    'explore.searchPlaceholder': 'Search careers...',
    'explore.allCategories': 'All categories',
    'explore.allTags': 'All tags',
    'explore.emptyCategory': 'No career data for this category yet. Please choose another category to explore more!',
    'explore.noData': 'No career data yet.',
    'explore.loadError': 'Failed to load data: {message}',
    'explore.loading': 'Loading...',
    'explore.loadMore': 'Load more'
  },
  ja: {
    'brand.tagline': '正しい方向を選んで、正しい道を歩みましょう。',
    'nav.chat': 'チャット',
    'nav.explore': '探索',
    'nav.analytics': '分析',
    'nav.admin': '管理',
    'nav.design': 'デザイン',
    'nav.light': 'ライト',
    'nav.dark': 'ダーク',
    'nav.loginRegister': 'ログイン / 登録',
    'nav.logout': 'ログアウト',
    'nav.language': '言語',
    'app.skip': 'メインコンテンツへスキップ',
    'app.needLogin': 'チャットを開始してプロフィールや履歴を保存するにはログインが必要です。ログイン/登録に進んで続行してください。',
  'auth.loginSuccess': 'ログインに成功しました！',
  'auth.registerSuccess': 'アカウント登録が完了しました！',
    'app.resources': 'リソース',
    'app.chat': 'チャット',
    'app.explore': '探索',
    'app.sourceCode': 'ソースコード',
    'app.legal': '法務',
    'app.privacy': 'プライバシーポリシー',
    'app.terms': '利用規約',
    'app.cookies': 'Cookie ポリシー',
    'app.rights': 'Career Guidance Chatbot (CGC) · All rights reserved.',
    'app.githubRepo': 'GitHub リポジトリ',
    'auth.login': 'ログイン',
    'auth.register': 'アカウント作成',
    'auth.emailOrUsername': 'メールアドレスまたはユーザー名',
    'auth.email': 'メールアドレス',
    'auth.usernameOptional': 'ユーザー名（任意）',
    'auth.usernamePlaceholder': '空白の場合、メールアドレスをユーザー名として使います',
    'auth.emailPlaceholder': 'メールアドレスを入力',
    'auth.identifierPlaceholder': 'メールアドレスまたはユーザー名を入力',
    'auth.password': 'パスワード',
    'auth.retypePassword': 'パスワード（再入力）',
    'auth.showPassword': 'パスワードを表示',
    'auth.hidePassword': 'パスワードを隠す',
    'auth.userType': 'アカウント種別',
    'auth.highSchool': '高校生',
    'auth.university': '大学生',
    'auth.professional': '社会人',
    'auth.adminFixed': '管理者アカウントは固定です。',
    'auth.offlineDemo': 'オフラインデモモードです。アカウントはブラウザ内に保存されます。',
    'auth.loggedIn': 'ログイン済みです',
    'auth.backToChat': 'チャットに戻る',
    'auth.processing': '処理中...',
    'auth.loginFailed': 'ログインに失敗しました',
    'auth.registerFailed': '登録に失敗しました',
    'auth.emailRequired': 'メールアドレスは必須です',
    'auth.emailSpace': 'メールアドレスに空白は使えません',
    'auth.emailLong': 'メールアドレスが長すぎます',
    'auth.emailInvalid': 'メールアドレスの形式が正しくありません',
    'auth.emailValid': '有効なメールアドレス',
    'auth.passwordRequired': 'パスワードは必須です',
    'auth.passwordWeak': 'パスワードの強度が不足しています',
    'auth.passwordMismatch': 'パスワードが一致しません',
    'auth.passwordMatch': 'パスワードが一致しました',
    'auth.strength': 'パスワード強度',
    'auth.weak': '弱い',
    'auth.medium': '普通',
    'auth.strong': '強い',
    'auth.criteria.length8': '8文字以上',
    'auth.criteria.lower': '小文字を含む (a-z)',
    'auth.criteria.upper': '大文字を含む (A-Z)',
    'auth.criteria.digit': '数字を含む (0-9)',
    'auth.criteria.symbol': '記号を含む (!@#$...)',
    'auth.criteria.noSpace': '空白なし',
    'auth.loginError': 'ログインに失敗しました。もう一度お試しください。',
    'auth.accountExists': 'そのアカウントは既に存在します',
    'chat.title': 'キャリア相談チャット',
    'chat.student': '高校生',
    'chat.university': '大学生',
    'chat.professional': '転職者',
    'chat.newChat': '新しいチャット',
    'chat.profile': '個人プロフィール',
    'chat.history': '会話履歴',
    'chat.deleteAll': 'すべて削除',
    'chat.noHistory': '会話はまだありません。',
    'chat.loginPrompt': 'チャットと履歴保存のために登録/ログインしてください',
    'chat.loginNow': '今すぐログイン',
    'chat.messagesCount': '{count} 件のメッセージ',
    'chat.renamePlaceholder': '会話名を入力',
    'chat.save': '保存',
    'chat.cancel': 'キャンセル',
    'chat.rename': '名前を変更',
    'chat.deleteChat': 'チャットを削除',
    'chat.chartTitle': 'あなたに合う職業',
    'chat.noChartData': 'グラフを表示するデータがまだありません。',
    'chat.bestMatch': '最も合う職業',
    'chat.noSuggestions': '提案はまだありません。いくつかの質問に答えてください。',
    'chat.showingTop': '最も適合度の高い職業を {count} 件表示しています。',
    'chat.adminEditor': '管理者エディター',
    'chat.adminEditorDesc': 'シナリオ、ノード、エッジを更新',
    'chat.openScenarioEditor': 'シナリオエディターを開く',
    'chat.adminOnly': '管理者アカウント専用です。',
    'chat.needLogin': 'チャットと履歴/プロフィールの保存にはログインが必要です。',
    'chat.fillProfile': '開始するには左側のプロフィールを入力してください...',
    'chat.locked': 'チャットはロックされています。「さらに質問する」を押して再開してください。',
    'chat.typeMessage': 'メッセージを入力...',
    'chat.loginToStart': 'チャットを開始するにはログインしてください...',
    'chat.loadHistoryFailed': '履歴を読み込めませんでした',
    'chat.configApi': 'サーバーに接続できません。バックエンドAPIを設定してください。',
    'chat.hello': 'こんにちは {name} さん！',
    'chat.helloGuest': 'こんにちは！',
    'chat.needLoginSave': 'プロフィールの保存にはログインが必要です。',
    'chat.saveFailed': 'プロフィールを保存できませんでした。',
    'chatWindow.hint': '「hello」または任意のメッセージを入力して開始できます。あなたに合う職業を提案するため、短い質問をします。',
    'chatWindow.hintEmpty': '「hello」と入力するか、最初のメッセージを送信してください。',
    'chatWindow.suggestions': '候補：',
    'chatWindow.suggestionsAnswer': '回答の提案:',
    'chatWindow.suggestionsQuestion': '次の質問の提案:',
    'chatWindow.followUp': '満足できない？さらに質問する',
    'chatWindow.inputLabel': 'メッセージを入力',
    'chatWindow.send': '送信',
    'chatWindow.hintStart': 'ヒント: 目標や強みを1〜2文で始めるか、「hello」とだけ入力してください。',
    'profile.group': 'ユーザー種別',
    'profile.selectGroup': 'ユーザー種別を選択',
    'profile.highSchool': '高校生',
    'profile.university': '大学生',
    'profile.professional': '社会人 / 転職',
    'profile.currentGrade': '現在の学年',
    'profile.universityYear': '大学の学年',
    'profile.gradePlaceholder': '現在の学年を入力',
    'profile.yearPlaceholder': '学年を入力',
    'profile.workYears': '経験年数',
    'profile.workYearsPlaceholder': '年数を入力',
    'profile.workStyle': '働き方',
    'profile.save': 'プロフィールを保存',
    'profile.clear': 'プロフィールとチャットを削除',
    'profile.loginToSave': '保存するにはログイン',
    'profile.loginBeforeSave': 'チャット開始前にログインしてプロフィールを保存してください。',
    'profile.unsaved': '変更を適用するにはプロフィールを保存してください',
    'result.matchProbability': '適合度',
    'result.chartLabel': 'ドーナツグラフ {percent}%',
    'splash.loading': '起動中...',
    'splash.skip': 'スキップ',
    'chat.translating': '翻訳中...',
    'explore.title': '職業を探索',
    'explore.subtitle': '職業データベースを閲覧できます',
    'explore.searchPlaceholder': '職業を検索...',
    'explore.allCategories': 'すべてのカテゴリ',
    'explore.allTags': 'すべてのタグ',
    'explore.emptyCategory': 'このカテゴリの職業データはまだありません。別のカテゴリを選んで探索してください。',
    'explore.noData': '職業データはまだありません。',
    'explore.loadError': 'データの読み込みに失敗しました: {message}',
    'explore.loading': '読み込み中...',
    'explore.loadMore': 'さらに読み込む'
  },
  ko: {
    'brand.tagline': '올바른 방향을 선택하고 올바른 길을 걸어가세요.',
    'nav.chat': '채팅',
    'nav.explore': '탐색',
    'nav.analytics': '분석',
    'nav.admin': '관리자',
    'nav.design': '디자인',
    'nav.light': '라이트',
    'nav.dark': '다크',
    'nav.loginRegister': '로그인 / 회원가입',
    'nav.logout': '로그아웃',
    'nav.language': '언어',
    'app.skip': '본문으로 건너뛰기',
    'app.needLogin': '채팅과 프로필/기록 저장을 시작하려면 로그인해야 합니다. 로그인/회원가입으로 이동해 계속하세요.',
  'auth.loginSuccess': '로그인에 성공했습니다!',
  'auth.registerSuccess': '회원가입이 완료되었습니다!',
    'app.resources': '자료',
    'app.chat': '채팅',
    'app.explore': '탐색',
    'app.sourceCode': '소스 코드',
    'app.legal': '법적 정보',
    'app.privacy': '개인정보 처리방침',
    'app.terms': '서비스 이용약관',
    'app.cookies': '쿠키 정책',
    'app.rights': 'Career Guidance Chatbot (CGC) · All rights reserved.',
    'app.githubRepo': 'GitHub 저장소',
    'auth.login': '로그인',
    'auth.register': '계정 만들기',
    'auth.emailOrUsername': '이메일 또는 사용자명',
    'auth.email': '이메일',
    'auth.usernameOptional': '사용자명 (선택 사항)',
    'auth.usernamePlaceholder': '비워 두면 이메일을 사용자명으로 사용',
    'auth.emailPlaceholder': '이메일 입력',
    'auth.identifierPlaceholder': '이메일 또는 사용자명 입력',
    'auth.password': '비밀번호',
    'auth.retypePassword': '비밀번호 재입력',
    'auth.showPassword': '비밀번호 표시',
    'auth.hidePassword': '비밀번호 숨기기',
    'auth.userType': '계정 유형',
    'auth.highSchool': '고등학생',
    'auth.university': '대학생',
    'auth.professional': '사회인',
    'auth.adminFixed': '관리자 계정은 고정되어 있습니다.',
    'auth.offlineDemo': '오프라인 데모 모드입니다. 계정은 브라우저에 로컬로 저장됩니다.',
    'auth.loggedIn': '로그인되어 있습니다',
    'auth.backToChat': '채팅으로 돌아가기',
    'auth.processing': '처리 중...',
    'auth.loginFailed': '로그인에 실패했습니다',
    'auth.registerFailed': '등록에 실패했습니다',
    'auth.emailRequired': '이메일은 필수입니다',
    'auth.emailSpace': '이메일에 공백이 포함될 수 없습니다',
    'auth.emailLong': '이메일이 너무 깁니다',
    'auth.emailInvalid': '이메일 형식이 올바르지 않습니다',
    'auth.emailValid': '유효한 이메일',
    'auth.passwordRequired': '비밀번호는 필수입니다',
    'auth.passwordWeak': '비밀번호가 충분히 강하지 않습니다',
    'auth.passwordMismatch': '비밀번호가 일치하지 않습니다',
    'auth.passwordMatch': '비밀번호가 일치합니다',
    'auth.strength': '비밀번호 강도',
    'auth.weak': '약함',
    'auth.medium': '보통',
    'auth.strong': '강함',
    'auth.criteria.length8': '최소 8자',
    'auth.criteria.lower': '소문자 포함 (a-z)',
    'auth.criteria.upper': '대문자 포함 (A-Z)',
    'auth.criteria.digit': '숫자 포함 (0-9)',
    'auth.criteria.symbol': '특수문자 포함 (!@#$...)',
    'auth.criteria.noSpace': '공백 없음',
    'auth.loginError': '로그인에 실패했습니다. 다시 시도하세요.',
    'auth.accountExists': '이미 존재하는 계정입니다',
    'chat.title': '진로 상담 채팅',
    'chat.student': '고등학생',
    'chat.university': '대학생',
    'chat.professional': '이직 희망자',
    'chat.newChat': '새 채팅',
    'chat.profile': '개인 프로필',
    'chat.history': '대화 기록',
    'chat.deleteAll': '모두 삭제',
    'chat.noHistory': '아직 대화가 없습니다.',
    'chat.loginPrompt': '채팅과 기록 저장을 위해 등록/로그인하세요',
    'chat.loginNow': '지금 로그인',
    'chat.messagesCount': '메시지 {count}개',
    'chat.renamePlaceholder': '대화 이름 입력',
    'chat.save': '저장',
    'chat.cancel': '취소',
    'chat.rename': '이름 바꾸기',
    'chat.deleteChat': '채팅 삭제',
    'chat.chartTitle': '당신에게 맞는 직업',
    'chat.noChartData': '차트를 표시할 데이터가 아직 없습니다.',
    'chat.bestMatch': '가장 잘 맞는 직업',
    'chat.noSuggestions': '아직 제안이 없습니다. 몇 가지 질문에 답하세요.',
    'chat.showingTop': '적합도가 가장 높은 직업 {count}개를 표시 중입니다.',
    'chat.adminEditor': '관리자 에디터',
    'chat.adminEditorDesc': '시나리오, 노드, 엣지 업데이트',
    'chat.openScenarioEditor': '시나리오 에디터 열기',
    'chat.adminOnly': '관리자 계정 전용입니다.',
    'chat.needLogin': '채팅과 기록/프로필 저장을 시작하려면 로그인해야 합니다.',
    'chat.fillProfile': '시작하려면 왼쪽 프로필을 입력하세요...',
    'chat.locked': "채팅이 잠겨 있습니다. '더 질문하기'를 눌러 다시 여세요.",
    'chat.typeMessage': '메시지 입력...',
    'chat.loginToStart': '채팅을 시작하려면 로그인하세요...',
    'chat.loadHistoryFailed': '기록을 불러오지 못했습니다',
    'chat.configApi': '서버에 연결할 수 없습니다. 백엔드 API를 설정하세요.',
    'chat.hello': '안녕하세요 {name}님!',
    'chat.helloGuest': '안녕하세요!',
    'chat.needLoginSave': '프로필을 저장하려면 로그인해야 합니다.',
    'chat.saveFailed': '프로필을 저장하지 못했습니다.',
    'chatWindow.hint': '"hello" 또는 아무 메시지나 입력해 시작하세요. 당신에게 맞는 직업을 제안하기 위해 짧은 질문을 드립니다.',
    'chatWindow.hintEmpty': '"hello"를 입력하거나 첫 메시지를 보내세요.',
    'chatWindow.suggestions': '추천:',
    'chatWindow.suggestionsAnswer': '답변 제안:',
    'chatWindow.suggestionsQuestion': '다음 질문 제안:',
    'chatWindow.followUp': '만족스럽지 않나요? 더 질문하기',
    'chatWindow.inputLabel': '메시지 입력',
    'chatWindow.send': '보내기',
    'chatWindow.hintStart': '팁: 목표/강점을 1~2문장으로 시작하거나 "hello"만 입력하세요.',
    'profile.group': '사용자 유형',
    'profile.selectGroup': '사용자 유형 선택',
    'profile.highSchool': '고등학생',
    'profile.university': '대학생',
    'profile.professional': '사회인 / 이직',
    'profile.currentGrade': '현재 학년',
    'profile.universityYear': '대학교 학년',
    'profile.gradePlaceholder': '현재 학년 입력',
    'profile.yearPlaceholder': '학년 입력',
    'profile.workYears': '경력 년수',
    'profile.workYearsPlaceholder': '년수 입력',
    'profile.workStyle': '근무 스타일',
    'profile.save': '프로필 저장',
    'profile.clear': '프로필 및 채팅 지우기',
    'profile.loginToSave': '저장하려면 로그인',
    'profile.loginBeforeSave': '채팅을 시작하기 전에 로그인하여 프로필을 저장하세요.',
    'profile.unsaved': '변경 사항을 적용하려면 프로필을 저장하세요',
    'result.matchProbability': '적합도',
    'result.chartLabel': '도넛 차트 {percent}%',
    'splash.loading': '시작 중...',
    'splash.skip': '건너뛰기',
    'chat.translating': '번역 중...',
    'explore.title': '직업 탐색',
    'explore.subtitle': '직업 데이터베이스 탐색',
    'explore.searchPlaceholder': '직업 검색...',
    'explore.allCategories': '모든 카테고리',
    'explore.allTags': '모든 태그',
    'explore.emptyCategory': '이 카테고리의 직업 데이터가 아직 없습니다. 다른 카테고리를 선택해 탐색해 보세요.',
    'explore.noData': '아직 직업 데이터가 없습니다.',
    'explore.loadError': '데이터를 불러오지 못했습니다: {message}',
    'explore.loading': '불러오는 중...',
    'explore.loadMore': '더 불러오기'
  },
  'zh-CN': {
    'brand.tagline': '选对方向，走对路。',
    'nav.chat': '聊天',
    'nav.explore': '探索',
    'nav.analytics': '分析',
    'nav.admin': '管理',
    'nav.design': '设计',
    'nav.light': '浅色',
    'nav.dark': '深色',
    'nav.loginRegister': '登录 / 注册',
    'nav.logout': '退出',
    'nav.language': '语言',
    'app.skip': '跳到主要内容',
    'app.needLogin': '您需要登录才能开始聊天并保存个人资料/对话历史。请前往登录/注册以继续。',
  'auth.loginSuccess': '登录成功！',
  'auth.registerSuccess': '注册成功！',
    'app.resources': '资源',
    'app.chat': '聊天',
    'app.explore': '探索',
    'app.sourceCode': '源代码',
    'app.legal': '法律',
    'app.privacy': '隐私政策',
    'app.terms': '服务条款',
    'app.cookies': 'Cookie 政策',
    'app.rights': 'Career Guidance Chatbot (CGC) · 保留所有权利。',
    'app.githubRepo': 'GitHub 仓库',
    'auth.login': '登录',
    'auth.register': '创建账户',
    'auth.emailOrUsername': '邮箱或用户名',
    'auth.email': '邮箱',
    'auth.usernameOptional': '用户名（可选）',
    'auth.usernamePlaceholder': '留空将使用邮箱作为用户名',
    'auth.emailPlaceholder': '输入邮箱',
    'auth.identifierPlaceholder': '输入邮箱或用户名',
    'auth.password': '密码',
    'auth.retypePassword': '再次输入密码',
    'auth.showPassword': '显示密码',
    'auth.hidePassword': '隐藏密码',
    'auth.userType': '账户类型',
    'auth.highSchool': '高中生',
    'auth.university': '大学生',
    'auth.professional': '在职人员',
    'auth.adminFixed': '管理员账户是固定的。',
    'auth.offlineDemo': '离线演示模式。账户保存在浏览器本地。',
    'auth.loggedIn': '您已登录',
    'auth.backToChat': '返回聊天',
    'auth.processing': '处理中...',
    'auth.loginFailed': '登录失败',
    'auth.registerFailed': '注册失败',
    'auth.emailRequired': '邮箱为必填项',
    'auth.emailSpace': '邮箱不能包含空格',
    'auth.emailLong': '邮箱太长',
    'auth.emailInvalid': '邮箱格式不正确',
    'auth.emailValid': '邮箱有效',
    'auth.passwordRequired': '密码为必填项',
    'auth.passwordWeak': '密码强度不足',
    'auth.passwordMismatch': '两次输入的密码不一致',
    'auth.passwordMatch': '两次输入的密码一致',
    'auth.strength': '密码强度',
    'auth.weak': '弱',
    'auth.medium': '中等',
    'auth.strong': '强',
    'auth.criteria.length8': '至少 8 个字符',
    'auth.criteria.lower': '包含小写字母 (a-z)',
    'auth.criteria.upper': '包含大写字母 (A-Z)',
    'auth.criteria.digit': '包含数字 (0-9)',
    'auth.criteria.symbol': '包含特殊字符 (!@#$...)',
    'auth.criteria.noSpace': '不含空格',
    'auth.loginError': '登录失败。请重试。',
    'auth.accountExists': '该账户已存在',
    'chat.title': '职业咨询聊天',
    'chat.student': '高中生',
    'chat.university': '大学生',
    'chat.professional': '转行者',
    'chat.newChat': '新建聊天',
    'chat.profile': '个人资料',
    'chat.history': '对话历史',
    'chat.deleteAll': '删除全部',
    'chat.noHistory': '暂无对话。',
    'chat.loginPrompt': '注册/登录以开始聊天并保存历史',
    'chat.loginNow': '立即登录',
    'chat.messagesCount': '{count} 条消息',
    'chat.renamePlaceholder': '输入对话名称',
    'chat.save': '保存',
    'chat.cancel': '取消',
    'chat.rename': '重命名',
    'chat.deleteChat': '删除聊天',
    'chat.chartTitle': '适合您的职业',
    'chat.noChartData': '暂无数据可显示图表。',
    'chat.bestMatch': '最匹配的职业',
    'chat.noSuggestions': '暂无建议。请回答几个问题。',
    'chat.showingTop': '正在显示匹配度最高的 {count} 个职业。',
    'chat.adminEditor': '管理员编辑器',
    'chat.adminEditorDesc': '更新场景、节点、边',
    'chat.openScenarioEditor': '打开场景编辑器',
    'chat.adminOnly': '仅管理员账户可用。',
    'chat.needLogin': '您需要登录才能开始聊天并保存历史/资料。',
    'chat.fillProfile': '请填写左侧资料以开始...',
    'chat.locked': "聊天已锁定。点击'继续提问'重新打开。",
    'chat.typeMessage': '输入消息...',
    'chat.loginToStart': '请登录以开始聊天...',
    'chat.loadHistoryFailed': '无法加载历史',
    'chat.configApi': '无法连接到服务器。请配置后端 API。',
    'chat.hello': '您好，{name}！',
    'chat.helloGuest': '您好！',
    'chat.needLoginSave': '您需要登录才能保存资料。',
    'chat.saveFailed': '无法保存资料。',
    'chatWindow.hint': '您可以输入 "hello" 或任意消息开始。我会主动提出简短问题，为您推荐最合适的职业。',
    'chatWindow.hintEmpty': '输入 "hello" 或发送第一条消息开始咨询。',
    'chatWindow.suggestions': '建议：',
    'chatWindow.suggestionsAnswer': '建议的回答：',
    'chatWindow.suggestionsQuestion': '建议的下一个问题：',
    'chatWindow.followUp': '不满意？继续提问',
    'chatWindow.inputLabel': '输入消息',
    'chatWindow.send': '发送',
    'chatWindow.hintStart': '提示：用 1-2 句话介绍您的目标/优势开始（或直接输入 "hello"）。',
    'profile.group': '用户类型',
    'profile.selectGroup': '选择用户类型',
    'profile.highSchool': '高中生',
    'profile.university': '大学生',
    'profile.professional': '在职 / 转行',
    'profile.currentGrade': '当前年级',
    'profile.universityYear': '大学年级',
    'profile.gradePlaceholder': '输入当前年级',
    'profile.yearPlaceholder': '输入学年',
    'profile.workYears': '工作年限',
    'profile.workYearsPlaceholder': '输入年限',
    'profile.workStyle': '工作方式',
    'profile.save': '保存资料',
    'profile.clear': '清除资料与聊天',
    'profile.loginToSave': '登录后保存资料',
    'profile.loginBeforeSave': '请先登录并保存资料再开始聊天。',
    'profile.unsaved': '请保存资料以应用更改',
    'result.matchProbability': '匹配度',
    'result.chartLabel': '环形图 {percent}%',
    'splash.loading': '正在启动...',
    'splash.skip': '跳过',
    'chat.translating': '翻译中...',
    'explore.title': '探索职业',
    'explore.subtitle': '浏览职业数据库',
    'explore.searchPlaceholder': '搜索职业...',
    'explore.allCategories': '全部类别',
    'explore.allTags': '全部标签',
    'explore.emptyCategory': '此类别暂无职业数据，请选择其他类别探索！',
    'explore.noData': '暂无职业数据。',
    'explore.loadError': '加载数据失败：{message}',
    'explore.loading': '加载中...',
    'explore.loadMore': '加载更多'
  }
};

const LanguageContext = createContext(null);

function detectInitialLocale() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored && LANGUAGES.some((l) => l.code === stored)) return stored;
  } catch {
    // ignore
  }
  const nav = typeof navigator !== 'undefined' ? (navigator.language || '') : '';
  const primary = nav.toLowerCase().split('-')[0];
  if (primary === 'ja') return 'ja';
  if (primary === 'ko') return 'ko';
  if (primary === 'zh') return 'zh-CN';
  if (primary === 'en') return 'en';
  return 'vi';
}

function interpolate(template, params) {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_, key) => (params[key] !== undefined ? String(params[key]) : `{${key}}`));
}

export function LanguageProvider({ children }) {
  const [locale, setLocaleState] = useState(detectInitialLocale);

  const setLocale = useCallback((next) => {
    const code = LANGUAGES.some((l) => l.code === next) ? next : 'vi';
    setLocaleState(code);
    try { localStorage.setItem(STORAGE_KEY, code); } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    try { document.documentElement.lang = locale; } catch { /* ignore */ }
  }, [locale]);

  const t = useCallback((key, params) => {
    const template = translations[locale]?.[key] ?? translations.vi[key] ?? key;
    return interpolate(template, params);
  }, [locale]);

  const value = useMemo(() => ({ locale, setLocale, t, languages: LANGUAGES }), [locale, setLocale, t]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    // Fallback keeps components renderable outside provider (should not happen).
    return {
      locale: 'vi',
      setLocale: () => {},
      languages: LANGUAGES,
      t: (key, params) => interpolate(translations.vi[key] ?? key, params)
    };
  }
  return ctx;
}

export function useTranslatedTextDetailed(text, source = 'vi') {
  const { locale } = useLanguage();
  const sourceText = text === null || typeof text === 'undefined' ? '' : String(text);
  const detected = detectSource(source, sourceText);
  const needsTranslation = Boolean(sourceText.trim() && detected !== locale);
  const stateKey = `${locale}|${detected}|${sourceText}`;
  const [state, setState] = useState({ key: stateKey, text: sourceText, ready: !needsTranslation });

  useEffect(() => {
    if (!needsTranslation) return undefined;
    let cancelled = false;
    const fallbackTimer = setTimeout(() => {
      if (!cancelled) setState({ key: stateKey, text: sourceText, ready: true });
    }, 10000);
    translateText(sourceText, { source: detected, target: locale })
      .then((translated) => {
        if (!cancelled) {
          clearTimeout(fallbackTimer);
          setState({ key: stateKey, text: translated || sourceText, ready: true });
        }
      })
      .catch(() => {
        if (!cancelled) {
          clearTimeout(fallbackTimer);
          setState({ key: stateKey, text: sourceText, ready: true });
        }
      });
    return () => {
      cancelled = true;
      clearTimeout(fallbackTimer);
    };
  }, [stateKey, sourceText, detected, locale, needsTranslation]);

  const view = state.key === stateKey ? state : { text: sourceText, ready: !needsTranslation };
  return { text: view.text, ready: view.ready, pending: needsTranslation && !view.ready };
}

export function useTranslatedText(text, source = 'vi') {
  return useTranslatedTextDetailed(text, source).text;
}

function isTranslatableText(value) {
  const text = String(value || '').trim();
  if (text.length < 3 || text.length > 800) return false;
  if (!/[A-Za-zÀ-ỹ぀-ヿ가-힯一-龥]/.test(text)) return false;
  if (/^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(text)) return false;
  if (/^https?:\/\//i.test(text)) return false;
  if (/^[\d\s.,:%+-]+$/.test(text)) return false;
  return true;
}

export function DomTranslator() {
  const { locale } = useLanguage();
  const textOriginalsRef = useRef(new Map());
  const attrOriginalsRef = useRef(new WeakMap());

  useEffect(() => {
    const textOriginals = textOriginalsRef.current;
    const attrOriginals = attrOriginalsRef.current;

    function getAttrOriginal(el, attr) {
      let byAttr = attrOriginals.get(el);
      if (!byAttr) { byAttr = new Map(); attrOriginals.set(el, byAttr); }
      if (!byAttr.has(attr)) byAttr.set(attr, el.getAttribute(attr));
      return byAttr.get(attr);
    }

    function restoreAll() {
      for (const [node, original] of textOriginals.entries()) {
        try { node.nodeValue = original; } catch { /* detached */ }
      }
      textOriginals.clear();
    }

    if (locale === 'vi') {
      restoreAll();
      return undefined;
    }

    let cancelled = false;
    let timer = null;
    let running = false;
    let selfMutatingUntil = 0;

    async function translateDom() {
      if (cancelled || !document.body) return;
      if (running) {
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => { translateDom().catch(() => {}); }, 300);
        return;
      }
      running = true;
      try {
      for (const node of Array.from(textOriginals.keys())) {
        if (!document.contains(node)) textOriginals.delete(node);
      }

      const jobs = new Map();
      const assignments = [];

      function queue(original, apply) {
        const trimmed = String(original || '').trim();
        if (!isTranslatableText(trimmed)) return;
        if (!jobs.has(trimmed)) jobs.set(trimmed, []);
        jobs.get(trimmed).push(apply);
        assignments.push(trimmed);
      }

      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          const parent = node.parentElement;
          if (!parent) return NodeFilter.FILTER_REJECT;
          if (parent.closest('[data-i18n-skip], [data-no-translate], script, style, textarea, input, select, code, pre')) return NodeFilter.FILTER_REJECT;
          return NodeFilter.FILTER_ACCEPT;
        }
      });
      const textNodes = [];
      while (walker.nextNode()) textNodes.push(walker.currentNode);

      for (const node of textNodes) {
        if (!textOriginals.has(node)) textOriginals.set(node, node.nodeValue || '');
        const original = textOriginals.get(node);
        const match = String(original).match(/^(\s*)([\s\S]*?)(\s*)$/);
        const prefix = match ? match[1] : '';
        const core = match ? match[2] : String(original);
        const suffix = match ? match[3] : '';
        queue(core, (translated) => { try { node.nodeValue = `${prefix}${translated}${suffix}`; } catch { /* detached */ } });
      }

      const attrEls = document.querySelectorAll('[placeholder], [title], [aria-label]');
      for (const el of attrEls) {
        if (el.closest && el.closest('[data-i18n-skip], [data-no-translate], script, style, textarea, select, code, pre')) continue;
        for (const attr of ['placeholder', 'title', 'aria-label']) {
          if (!el.hasAttribute(attr)) continue;
          const original = getAttrOriginal(el, attr);
          queue(original, (translated) => { try { el.setAttribute(attr, translated); } catch { /* ignore */ } });
        }
      }

      const unique = Array.from(jobs.keys());
      const batches = [];
      for (let i = 0; i < unique.length; i += 40) batches.push(unique.slice(i, i + 40));
      // Run up to 3 batches concurrently instead of strictly sequential awaits:
      // each batch is independent (results are applied by original text), so
      // page-wide translation finishes roughly 2-3x sooner with identical output.
      let batchCursor = 0;
      async function batchWorker() {
        while (batchCursor < batches.length) {
          if (cancelled) return;
          const batch = batches[batchCursor];
          batchCursor += 1;
          let translatedList;
          try {
            translatedList = await translateBatch(batch, { source: 'auto', target: locale });
          } catch {
            translatedList = batch;
          }
          batch.forEach((original, idx) => {
            const translated = translatedList[idx] || original;
            (jobs.get(original) || []).forEach((apply) => apply(translated));
          });
          selfMutatingUntil = Date.now() + 400;
        }
      }
      await Promise.all(Array.from({ length: Math.min(3, batches.length) }, () => batchWorker()));
      } finally {
        running = false;
      }
    }

    const observer = typeof MutationObserver !== 'undefined'
      ? new MutationObserver(() => {
          if (timer) clearTimeout(timer);
          const delay = Date.now() < selfMutatingUntil ? 500 : 250;
          timer = setTimeout(() => { translateDom().catch(() => {}); }, delay);
        })
      : null;
    if (observer && document.body) {
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ['placeholder', 'title', 'aria-label']
      });
    }
    translateDom().catch(() => {});

    return () => {
      cancelled = true;
      if (observer) observer.disconnect();
      if (timer) clearTimeout(timer);
    };
  }, [locale]);

  return null;
}
