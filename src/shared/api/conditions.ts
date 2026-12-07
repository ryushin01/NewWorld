// 기록 쓰기의 "그날 날씨 불러오기". 무료 Open-Meteo API로 방문 시각의 날씨와 기온을 가져옵니다.

import redaxios from 'redaxios';

export type Conditions = { weather: string; temperature: number | null };

/** 세계기상기구(WMO) 날씨 코드 → 한국어. 코드 여러 개를 한 이름으로 묶습니다. */
const WMO: [number[], string][] = [
  [[0], '맑음'],
  [[1, 2], '구름 조금'],
  [[3], '흐림'],
  [[45, 48], '안개'],
  [[51, 53, 55, 56, 57], '이슬비'],
  [[61, 63, 65, 66, 67, 80, 81, 82], '비'],
  [[71, 73, 75, 77, 85, 86], '눈'],
  [[95, 96, 99], '뇌우'],
];

/** WMO 코드에 맞는 한국어 이름. 모르는 코드면 빈 문자열입니다. */
const describeWeather = (code: number) => WMO.find(([codes]) => codes.includes(code))?.[1] ?? '';

/** 세계 어디든 시차 계산이 필요 없도록 UTC로 묻고 UTC 시각('2026-11-16T09:00')으로 찾습니다. */
export const toUtcHour = (iso: string) => `${new Date(iso).toISOString().slice(0, 13)}:00`;

type Hourly = { time: string[] } & Record<string, (number | null)[] | string[]>;
type WeatherResponse = { hourly?: Hourly };

/** 시간별 응답에서 그 시각 칸의 숫자를 꺼냅니다. 없거나 숫자가 아니면 null입니다. */
const valueAt = (data: WeatherResponse | null, field: string, hour: string) => {
  // time 배열에서 그 시각의 위치를 찾고, 같은 위치의 값을 날씨 코드·기온 배열에서 꺼냅니다.
  const index = data?.hourly?.time.indexOf(hour) ?? -1;
  // 응답에 그 시각이 없으면 값도 없습니다.
  if (index < 0) return null;
  const value = data?.hourly?.[field]?.[index];
  // 숫자가 아닌 값(null·문자열)은 없는 값으로 봅니다.
  return typeof value === 'number' ? value : null;
};

export const parseConditions = (data: WeatherResponse | null, iso: string): Conditions | null => {
  // 방문 시각을 응답의 time 형식('...T09:00')에 맞춥니다.
  const hour = toUtcHour(iso);
  const code = valueAt(data, 'weather_code', hour);
  const temperature = valueAt(data, 'temperature_2m', hour);
  // 둘 다 없으면 보여 줄 날씨가 없다는 뜻으로 null을 돌려줍니다.
  if (code === null && temperature === null) return null;
  // 코드가 없거나 모르는 코드면 날씨 글자는 빈 문자열입니다.
  return { weather: code === null ? '' : describeWeather(code), temperature };
};

/** 오래된 날짜는 예보 API에 없어 과거 기록(archive) API로 묻습니다. */
const ARCHIVE_AFTER_DAYS = 80;
const isOk = (status: number) => status >= 200 && status < 300;

/** 연결이 느리면 버튼이 오래 돌기만 하므로 이 시간이 지나면 멈추고 다시 시도하게 합니다. */
const TIMEOUT_MS = 10000;

export const fetchConditions = async (latitude: number, longitude: number, iso: string) => {
  // 'YYYY-MM-DD' 날짜만 떼어 하루 범위로 요청합니다.
  const date = toUtcHour(iso).slice(0, 10);
  // 방문한 지 며칠이 지났는지(일 단위)입니다.
  const age = (Date.now() - new Date(iso).getTime()) / (24 * 60 * 60 * 1000);
  // 최근 날짜는 예보 API, 오래된 날짜는 과거 기록 API 주소를 씁니다.
  const host =
    age > ARCHIVE_AFTER_DAYS
      ? 'archive-api.open-meteo.com/v1/archive'
      : 'api.open-meteo.com/v1/forecast';
  // AbortController는 진행 중인 fetch를 중간에 끊는 표준 도구입니다.
  const controller = new AbortController();
  // 제한 시간이 지나면 요청을 끊습니다. 끝나면 finally에서 타이머를 지웁니다.
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    // redaxios 0.5는 signal을 fetch에 넘기지 않으므로 fetch를 감싸 시간 제한을 겁니다.
    // 상태 코드가 실패여도 예외 대신 null(날씨 없음)로 돌려주던 동작을 지키려고 모든 상태를 받습니다(validateStatus).
    const response = await redaxios.get<WeatherResponse>(
      // timezone=GMT로 UTC 기준 시간별 날씨 코드와 기온만 받습니다.
      `https://${host}?latitude=${latitude}&longitude=${longitude}&start_date=${date}&end_date=${date}&timezone=GMT&hourly=weather_code,temperature_2m`,
      {
        validateStatus: () => true,
        fetch: (input, init) => fetch(input, { ...init, signal: controller.signal }),
      },
    );
    // 서버 오류는 예외 없이 '날씨 없음'으로 처리해 기록 저장을 막지 않습니다.
    if (!isOk(response.status)) return parseConditions(null, iso);
    // redaxios는 JSON을 읽지 못하면 글자 그대로 두므로, 예전 response.json()처럼 실패로 처리합니다.
    if (typeof response.data !== 'object') throw new SyntaxError('날씨 응답이 JSON이 아닙니다.');
    return parseConditions(response.data, iso);
  } finally {
    // 정상이든 실패든 타이머를 정리해, 남은 타이머가 뒤늦게 abort하지 않게 합니다.
    clearTimeout(timer);
  }
};
