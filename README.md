# AI 회의록 자동 생성기

이 프로젝트는 Google Gemini API를 활용하여 회의 음성을 텍스트로 변환하고, 자동으로 요약/Task 추출 후 Word 문서로 저장해주는 웹 애플리케이션입니다.

## 1. 사전 준비

*   **Node.js**: 최신 버전의 Node.js가 설치되어 있어야 합니다.
*   **API Key**: Google AI Studio에서 발급받은 Gemini API Key가 필요합니다.

## 2. 설치 방법

압축을 해제한 폴더에서 터미널을 열고 다음 명령어를 입력합니다.

```bash
npm install
```

## 3. API Key 설정 (필수)

프로젝트 루트 경로에 `.env` 파일을 생성하고 다음과 같이 입력하세요.

```env
API_KEY=여기에_당신의_API_KEY를_입력하세요
```

## 4. 일반 웹 호스팅 배포 방법 (Apache, Nginx, Netlify, Vercel 등)

이 프로젝트는 별도의 백엔드 서버(Node.js, Python 등) 없이 **정적 파일(Static Files)**로 배포할 수 있습니다.

### 1단계: 빌드 실행
터미널에서 아래 명령어를 실행하세요.
```bash
npm run build
```
이 명령어를 실행하면 `dist` 폴더가 생성됩니다. 이때 `.env` 파일에 설정한 API KEY가 자동으로 코드에 포함됩니다.

### 2단계: 서버 업로드
생성된 `dist` 폴더 **안에 있는 모든 파일**(`index.html` 및 `assets` 폴더 등)을 웹 서버의 루트 디렉토리(예: `public_html` 또는 `www`)에 업로드하세요.

### 3단계: 접속
도메인 주소로 접속하면 바로 사용할 수 있습니다.

> **주의**: API Key가 빌드된 파일에 포함되므로, 공개된 저장소(GitHub 등)에 `dist` 폴더나 `.env` 파일을 올리지 않도록 주의하세요.

## 5. 개발 모드 실행 (로컬 테스트)

```bash
npm run dev
```
