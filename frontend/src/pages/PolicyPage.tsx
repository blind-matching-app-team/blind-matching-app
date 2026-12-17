import { Link } from 'react-router-dom';
import './PolicyPage.css';

// Example wording only. Replace with the legally reviewed text before launch; SY_TERMS
// (versioned terms) exists in the schema but has no API or content yet.
type Section = { title: string; body: string[] };

const EFFECTIVE_DATE = '2026-12-17';

const termsSections: Section[] = [
  {
    title: '제1조 (목적)',
    body: [
      '이 약관은 Blind Matching(이하 "서비스")이 제공하는 블라인드 매칭 및 대화 서비스의 이용과 관련하여 서비스와 회원 간의 권리, 의무 및 책임 사항을 정합니다.',
    ],
  },
  {
    title: '제2조 (회원가입)',
    body: [
      '회원가입은 만 19세 이상인 사람이 이 약관과 개인정보처리방침에 동의하고 가입 절차를 마치면 성립합니다.',
      '매칭을 이용하려면 본인인증을 완료해야 하며, 타인의 정보로 가입하거나 인증할 수 없습니다.',
    ],
  },
  {
    title: '제3조 (서비스의 내용)',
    body: [
      '서비스는 프로필과 온보딩 답변을 바탕으로 상대를 매칭하고, 대화가 이어질수록 프로필을 단계적으로 공개합니다.',
      '매칭 기회, 재매칭권, 구독 등 일부 기능은 유료로 제공될 수 있으며, 가격과 혜택은 구매 화면에 표시합니다.',
    ],
  },
  {
    title: '제4조 (회원의 의무)',
    body: [
      '회원은 욕설, 허위 프로필, 금전 요구 등 사기 행위, 부적절한 콘텐츠 게시를 해서는 안 됩니다.',
      '상대의 동의 없이 대화 내용이나 공개된 프로필을 외부에 유출해서는 안 됩니다.',
    ],
  },
  {
    title: '제5조 (신고와 이용 제한)',
    body: [
      '서비스는 신고 내용을 검토하여 누적 횟수와 중대성에 따라 경고, 기간 이용 제한, 영구 이용 정지 조치를 할 수 있습니다.',
      '사기 및 부적절한 콘텐츠 신고는 검토가 끝날 때까지 새 매칭 참여가 제한될 수 있습니다.',
    ],
  },
  {
    title: '제6조 (회원 탈퇴)',
    body: [
      '회원은 언제든지 마이페이지에서 탈퇴할 수 있습니다. 탈퇴하면 진행 중인 매칭이 종료되고 개인정보는 익명화됩니다.',
      '관계 법령에 따라 보관해야 하는 결제 기록 등은 정해진 기간 동안 보관 후 파기합니다.',
    ],
  },
  {
    title: '제7조 (면책)',
    body: [
      '서비스는 회원 간의 만남이나 대화로 발생한 분쟁에 대해 고의 또는 중대한 과실이 없는 한 책임을 지지 않습니다.',
    ],
  },
];

const privacySections: Section[] = [
  {
    title: '1. 수집하는 개인정보',
    body: [
      '필수: 이메일, 비밀번호(암호화 저장), 닉네임, 생년월일, 성별, 지역',
      '선택: 프로필 사진, MBTI, 키, 직업, 자기소개, 온보딩 답변, 매칭 선호조건',
      '본인인증 시: 인증 기관이 제공하는 연계정보(CI, 해시로만 저장)와 생년월일',
    ],
  },
  {
    title: '2. 이용 목적',
    body: [
      '회원 식별과 로그인, 매칭 추천과 단계적 프로필 공개, 신고 처리와 부정 이용 방지, 결제와 이용권 관리',
    ],
  },
  {
    title: '3. 보관 기간',
    body: [
      '회원 탈퇴 시 지체 없이 익명화하거나 파기합니다.',
      '전자상거래법에 따라 결제 기록은 5년간 보관합니다.',
    ],
  },
  {
    title: '4. 사진인증 셀피',
    body: ['사진인증을 위해 촬영한 셀피는 프로필 사진과 대조하는 데에만 쓰며 저장하지 않습니다.'],
  },
  {
    title: '5. 제3자 제공 및 처리 위탁',
    body: [
      '법령에 근거가 있거나 회원이 동의한 경우를 제외하고 개인정보를 제3자에게 제공하지 않습니다.',
      '결제 처리(토스페이먼츠), 본인인증 등 서비스 제공에 필요한 업무를 위탁할 수 있습니다.',
    ],
  },
  {
    title: '6. 회원의 권리',
    body: [
      '회원은 언제든지 자신의 개인정보를 조회·수정하거나 탈퇴를 통해 처리 정지를 요청할 수 있습니다.',
    ],
  },
];

function PolicyLayout({ title, sections }: { title: string; sections: Section[] }) {
  return (
    <main className="policy-shell">
      <article className="ui-enter policy-card" aria-labelledby="policy-title">
        <p className="policy-example">예시 문서 · 실제 서비스 약관이 아니에요</p>
        <h1 id="policy-title">{title}</h1>
        <p className="policy-date">시행일 {EFFECTIVE_DATE}</p>
        {sections.map((section) => (
          <section key={section.title}>
            <h2>{section.title}</h2>
            {section.body.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </section>
        ))}
        <nav className="policy-links" aria-label="약관">
          <Link to="/terms">이용약관</Link>
          <Link to="/privacy">개인정보처리방침</Link>
          <Link to="/signup">회원가입으로</Link>
        </nav>
      </article>
    </main>
  );
}

export function TermsPage() {
  return <PolicyLayout title="이용약관" sections={termsSections} />;
}

export function PrivacyPage() {
  return <PolicyLayout title="개인정보처리방침" sections={privacySections} />;
}
