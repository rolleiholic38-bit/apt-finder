# 조건으로 아파트 찾기

수도권 아파트를 조건으로 거르는 웹앱입니다.

- 가장 가까운 역까지 거리
- 그 역에서 고른 서울 역(서울·마포·경복궁·광화문·왕십리·시청·종각 등)까지 지하철 시간, 환승 여부
- 올해 국토교통부 실거래가, 직방 시세, 세대수, 준공연도, 평형

## 자동 업데이트

`.github/workflows/update.yml` 이 매일 새벽 4시(한국 시간)에 돌아갑니다.

- 국토부 아파트 매매 실거래가(올해): 매일 새로 받음. 저장소 Settings → Secrets and variables → Actions 에 `MOLIT_KEY`(data.go.kr 인증키)가 있어야 합니다.
- 직방 단지 목록·시세: 6일이 지났을 때 다시 받음.
- 네이버 도보거리는 네이버가 서버 접속을 막아서 PC에서 따로 모읍니다.

새 자료를 못 받은 날은 전날 자료를 그대로 씁니다.

## 파일

- `site/` 앱 (index.html, route.js, graph.json, apts.json, meta.json)
- `data/base.json` 실거래를 붙이기 전 단지 목록
- `scripts/` 자료 받기와 만들기
