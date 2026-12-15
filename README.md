# DankangE.github.io

남찬호(DankangE)의 포트폴리오 사이트입니다. 첫 문장은 "생각을 현실로 만드는 개발자"입니다. https://dankange.github.io/

- 빌드 단계 없는 정적 페이지입니다. `index.html`, 첫 화면 영상 `assets/intro.js`, `assets/`(이미지, 글꼴, 파비콘, 공유 이미지)로 이루어져 있습니다.
- 첫 화면 영상: 홈으로 들어오면 매번 약 17초 재생되고, 건너뛰기 버튼·스크롤·키 입력으로 바로 본문으로 넘어갑니다. 움직임 줄이기 설정이나 `#gallery` 같은 주소로 들어오면 재생하지 않습니다.
- GitHub Pages가 `main` 브랜치 루트를 그대로 배포합니다. `.nojekyll`로 Jekyll 처리를 끕니다.
- 로컬 확인: `python3 -m http.server 8000` 후 http://localhost:8000/
- 2023년 첫 버전은 git 기록에 남아 있습니다.
- 글꼴: Pretendard, JetBrains Mono, Hahmlet (SIL Open Font License 1.1, 라이선스 파일은 `assets/fonts/` 안). Hahmlet은 첫 문장 글자만 남긴 부분 글꼴입니다. 첫 문장을 바꾸면 `pyftsubset`으로 다시 만듭니다.
- 회사 작업 샘플 화면: `docs/mock-screens/`의 HTML을 `render.mjs`로 찍어 `assets/img/sample-*.webp`로 저장합니다. 이름, 숫자, 날짜는 모두 지어낸 것이고 실제 서비스 화면이 아닙니다.
- 공유 이미지 `assets/og.jpg`는 첫 화면 영상의 제목 장면을 1200×630으로 찍은 것입니다.
