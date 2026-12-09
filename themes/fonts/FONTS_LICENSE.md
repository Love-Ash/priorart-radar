# 글꼴 고지

이 폴더의 글꼴은 덱의 공개 사본(tools/bundle.py)과 함께 정적 호스팅에 올라간다.
모두 SIL Open Font License(OFL) 1.1 글꼴이다. 웹사이트와 서버에 올려 쓰는 것은 되고, 폰트 파일만 따로 파는 것은 안 된다.
복제해 배포할 때는 저작권 고지와 라이선스 전문을 같이 둔다. 그 둘이 같은 폴더의 OFL.txt 에 있고, bundle.py 는 OFL.txt 가 없으면 사본을 만들지 않는다.

| 파일 | 글꼴 | 저작권(글꼴 파일 안 기록 그대로) | 라이선스 |
|---|---|---|---|
| NanumSquareNeo-Regular, Bold, ExtraBold, Heavy (.woff2) | 나눔스퀘어 네오 | Copyright © 2022 NAVER Corp. All rights reserved. Font Designed by Sandoll Inc. | OFL(네이버 나눔 글꼴 라이선스) |
| NanumSquareRound-R, B, EB (.woff2) | 나눔스퀘어 라운드 | Copyright © NAVER Corp. | OFL(네이버 나눔 글꼴 라이선스) |
| jetbrains-mono-latin-wght-normal.woff2 | JetBrains Mono(라틴) | Copyright 2020 The JetBrains Mono Project Authors | SIL OFL 1.1 |
| NotoSerifKR-500, 600, 700 (.woff2) | Noto Serif KR | © 2017-2023 Adobe (http://www.adobe.com/). | SIL OFL 1.1 |
| WantedSans-Regular, Medium, SemiBold, Bold (.woff2) | Wanted Sans | Copyright © 2024 Wanted Lab, Inc. | SIL OFL 1.1 |
| DeckTnumDigits-400, 700, 800, 900 (.woff2) | Deck Tnum Digits(나눔스퀘어 네오 숫자 수정본) | Copyright © 2022 NAVER Corp. All rights reserved. Font Designed by Sandoll Inc. | OFL(네이버 나눔 글꼴 라이선스) |

- DeckTnumDigits woff2 는 위 나눔스퀘어 네오 네 굵기에서 숫자 0~9 만 남기고, 숫자마다 그 굵기의 가장 넓은 숫자 폭을 주어 글리프를 가운데로
  옮긴 수정본이다(tools/make_tnum_digits.py, 2026-12-01). 원본에 고정폭 숫자(tnum)가 없어 calc.css 의 가정 바꾸기 칸이 쓴다.
  수정본이라 이름을 Deck Tnum Digits 로 바꿨다(name 1, 4, 6, 16번). 저작권과 라이선스 기록(name 0, 13, 14번)은 원본 그대로다.

- Noto Serif KR woff2 는 이 PC 에 설치된 가변판 NotoSerifKR-VF.ttf(판 2.02)를 tools/subset_font.py 로 정적 굵기 500, 600, 700 으로 굳히고,
  KS X 1001 한글 2,350자와 ASCII, 덱(wowder-1026)에 쓰인 글자만 남긴 수정본이다(2026-10-19). 글꼴 이름은 Noto Serif KR 그대로 두었다.
  글꼴 파일 안의 저작권과 라이선스 기록(name 0, 13, 14번)에는 예약 글꼴 이름이 없다(2026-10-19 fontTools 로 확인).
  원본 배포처의 OFL 문서에 예약 이름이 적혀 있는지는 이날 열어 보지 않았다. 공개 배포 전에 Google Fonts 의 Noto Serif KR 라이선스 문서를 한 번 본다.

- 나눔스퀘어 네오 배포처: https://campaign.naver.com/nanumsquare_neo/
- OFL 원문: https://openfontlicense.org/open-font-license-official-text/ . OFL.txt 의 본문은 디스크에 있던 공식 OFL 1.1 원문을 글자 하나 바꾸지 않고 옮겼다(2026-10-14, diff 로 확인).
- 나눔스퀘어 네오 woff2 는 네이버가 배포한 TTF(NanumSquareNeoTTF, 판 1.000)를 형식만 woff2 로 바꾼 것이다. 글꼴 데이터와 이름은 그대로다.
- 나눔스퀘어 라운드 woff2 는 이 PC에 설치된 NanumSquareRound R, B, EB TTF를 fontTools 로 형식만 woff2 로 바꾼 것이다(2026-11-25). 글꼴 데이터와 이름은 그대로다.
  OFL 은 형식 변환도 수정본(Modified Version)으로 보고, 원본에 예약 글꼴 이름(Reserved Font Name)이 있으면 수정본에 그 이름을 쓰는 데 허락이 필요하다.
  글꼴 파일 안의 저작권과 라이선스 기록(name 테이블 0, 13, 14번)에는 예약 글꼴 이름이 없다(2026-10-14 fontTools 로 확인).
  네이버 원문 라이선스 페이지(hangeul.naver.com)는 열지 못해 거기에 예약 이름이 적혀 있는지는 아직 모른다. 첫 공개 배포 전에 그 페이지를 한 번 본다.
- 확인 출처: 산돌구름의 나눔스퀘어 네오 안내(라이선스 OFL, 웹사이트와 서버 탑재 사용 가능, 재배포할 때 저작권 안내와 라이선스 전문 포함), 2026-10-14.

- Wanted Sans woff2 는 이 PC 에 설치된 WantedSans-*.ttf(판 1.003)를 fontTools 로 woff2 로만 바꾼 것이다(글리프·이름 그대로, 2026-12-02). 스튜디오 테마(themes/studio.css)가 쓴다.
