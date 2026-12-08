# 대전광역시 모범음식점 지도 찾기

공공데이터포털의 대전광역시 문화관광(모범음식점) OpenAPI를 조회해 상호·메뉴·자치구별로 검색하고, 결과를 지도에서 위치와 함께 확인하는 플러스원 페이지입니다.

* **만든 사람:** 방준태 (`juntaebang882`)

## 사용 API

| API 이름 | 제공기관 | 대표 요청 주소 | 키 이름 | 발급처와 승인 시간 |
| :--- | :--- | :--- | :--- | :--- |
| [개발계정] 대전광역시 문화관광(모범음식점) | 대전광역시 | `https://apis.data.go.kr/6300000/openapi2022/restrnt/getRestrntList` | `FOOD_KEY` | 공공데이터포털(data.go.kr) 활용신청(개발계정) |
| Nominatim 주소 검색 API | OpenStreetMap | `https://nominatim.openstreetmap.org/search` | 키 없음 | 오픈 API (좌표 미포함 주소 보완용) |

## 가져가는 법

1. `pages/juntaebang882/` 폴더를 대상 저장소의 `pages/` 아래로 복사합니다.
2. `pages/juntaebang882/keys.js`에 `FOOD_KEY` 값을 넣습니다.
3. 공용 `config.js`의 `PAGES` 배열에 `{ id: "juntaebang882", name: "대전 모범음식점 지도 찾기" }`를 추가하면 목록 페이지에 연결됩니다.

## 출처

* 모범음식점 데이터: 대전광역시 문화관광(모범음식점) OpenAPI (공공데이터포털)
* 지도 타일 및 위치 표시: OpenStreetMap contributors / Leaflet