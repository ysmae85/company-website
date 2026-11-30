/* js/app.js - 공통 UI 제어 및 문의하기 폼 통합 모듈 */

document.addEventListener('DOMContentLoaded', () => {
    initMobileMenu();
    initContactForm();
});

/**
 * 1. 모바일 햄버거 메뉴 토글 기능
 */
function initMobileMenu() {
    const toggleBtn = document.getElementById('menuToggle');
    const mainNav = document.getElementById('mainNav');

    if (!toggleBtn || !mainNav) return;

    toggleBtn.addEventListener('click', () => {
        const isOpen = mainNav.classList.toggle('open');
        toggleBtn.setAttribute('aria-expanded', isOpen);
    });

    // 화면 리사이즈 시 데스크톱 너비로 돌아오면 모바일 메뉴 초기화
    window.addEventListener('resize', () => {
        if (window.innerWidth > 768 && mainNav.classList.contains('open')) {
            mainNav.classList.remove('open');
            toggleBtn.setAttribute('aria-expanded', 'false');
        }
    });
}

/**
 * 2. 국문/영문 공용 문의하기 폼 처리 (클로저로 캡차 정답 은닉)
 */
function initContactForm() {
    const form = document.getElementById('contactForm');
    if (!form) return; // 문의하기 페이지가 아니면 종료

    const isEnglish = document.documentElement.lang === 'en';
    const msgBox = document.getElementById('response-msg');
    const btn = document.getElementById('submit-btn');
    const captchaLabel = document.getElementById('captcha-label');

    // 다국어 메시지 사전
    const i18n = {
        captchaPrompt: (a, b) => isEnglish
        ? `Security Check: What is ${a} + ${b}?`
        : `보안 인증: ${a} + ${b} = ? 의 결과는?`,
        captchaError: isEnglish
        ? 'Incorrect security answer. Please try again.'
        : '보안 인증 답이 틀렸습니다. 다시 확인해주세요.',
        sending: isEnglish ? 'Sending...' : '전송 중...',
        defaultBtn: isEnglish ? 'Send Message' : '문의 전송하기',
            timeoutError: isEnglish
            ? 'Server response timed out. Please contact us directly at sales@iljeong-eng.com.'
            : '서버 응답 시간이 초과되었습니다. 급하신 경우 sales@iljeong-eng.com으로 직접 문의해 주세요.',
            networkError: isEnglish
            ? 'An error occurred while sending. Please try again later.'
            : '전송 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.'
    };

    // 캡차 생성 (클로저 내부 변수로 보호)
    let num1 = Math.floor(Math.random() * 8) + 2;
    let num2 = Math.floor(Math.random() * 8) + 2;
    let correctAnswer = num1 + num2;
    captchaLabel.textContent = i18n.captchaPrompt(num1, num2);

    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        // 허니팟 필드 프론트엔드 1차 차단
        const honeypotVal = document.getElementById('website').value;
        if (honeypotVal !== '') {
            return;
        }

        const userCaptcha = parseInt(document.getElementById('captcha').value, 10);
        if (userCaptcha !== correctAnswer) {
            msgBox.style.color = '#dc2626';
            msgBox.textContent = i18n.captchaError;
            return;
        }

        btn.disabled = true;
        btn.textContent = i18n.sending;
        msgBox.textContent = '';

        // 10초 타임아웃 컨트롤러 설정
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10000);

        try {
            let ip = 'UNKNOWN_IP';
            try {
                const ipRes = await fetch('https://api.ipify.org?format=json', { signal: controller.signal });
                const ipData = await ipRes.json();
                ip = ipData.ip;
            } catch (err) {
                // IP 조회 실패 시에도 문의 전송은 계속 진행
            }

            let browserId = localStorage.getItem('iljeong_client_id');
            if (!browserId) {
                browserId = 'BID_' + Math.random().toString(36).substring(2) + Date.now();
                localStorage.setItem('iljeong_client_id', browserId);
            }

            const formData = {
                name: document.getElementById('name').value.trim(),
                          email: document.getElementById('email').value.trim(),
                          message: document.getElementById('message').value.trim(),
                          website: honeypotVal,
                          clientKey: `${ip}_${browserId}`,
                          lang: isEnglish ? 'EN' : 'KO'
            };

            const GAS_URL = 'https://script.google.com/macros/s/AKfycbzdqYV3PLiv3BZ8tT4j4eCDB_Pe7UXDGgO2UG52s3_YFIf-sqsyghAq_KtNPUCqeanZ/exec';

            const response = await fetch(GAS_URL, {
                method: 'POST',
                body: JSON.stringify(formData),
                                         signal: controller.signal
            });

            clearTimeout(timeoutId);
            const result = await response.json();

            if (result.status === 'success') {
                msgBox.style.color = '#1b4332';
                msgBox.textContent = result.message;
                form.reset();
                          // 전송 성공 후 캡차 갱신
                          num1 = Math.floor(Math.random() * 8) + 2;
                num2 = Math.floor(Math.random() * 8) + 2;
                correctAnswer = num1 + num2;
                captchaLabel.textContent = i18n.captchaPrompt(num1, num2);
            } else {
                msgBox.style.color = '#dc2626';
                msgBox.textContent = result.message;
            }
        } catch (err) {
            clearTimeout(timeoutId);
            msgBox.style.color = '#dc2626';
            if (err.name === 'AbortError') {
                msgBox.textContent = i18n.timeoutError;
            } else {
                msgBox.textContent = i18n.networkError;
            }
        } finally {
            btn.disabled = false;
            btn.textContent = i18n.defaultBtn;
        }
    });
}
