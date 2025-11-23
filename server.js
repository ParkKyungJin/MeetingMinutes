import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// 정적 파일 제공 (dist 폴더)
app.use(express.static(path.join(__dirname, 'dist')));

// 모든 요청을 index.html로 라우팅 (SPA 지원)
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`
  🚀 서버가 실행되었습니다!
  
  > 로컬 접속: http://localhost:${PORT}
  > 사용법: 브라우저를 열고 위 주소로 접속하세요.
  `);
});