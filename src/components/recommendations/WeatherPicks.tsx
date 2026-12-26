

import { useEffect, useState } from 'react';
import { Link } from '../ui/SafeLink';

type WeatherType = 'clear' | 'cloudy' | 'rain' | 'snow' | 'hot' | 'cold';

interface WeatherRecommendation {
  type: WeatherType;
  icon: string;
  title: string;
  description: string;
  venues: { name: string; reason: string; link: string }[];
}

const WEATHER_RECS: Record<WeatherType, WeatherRecommendation> = {
  clear: {
    type: 'clear',
    icon: '☀️',
    title: '맑은 날씨에 딱!',
    description: '야외 테라스가 있는 곳을 추천드려요',
    venues: [
      { name: '압구정라운지 디엠', reason: '감성 하이엔드 라운지', link: '/lounges/apgujeonglounge-dm' },
      { name: '수원찬스돔나이트', reason: '탁 트인 홀에서 즐기는 나이트', link: '/nights/suwonchansdomnight' },
    ],
  },
  rain: {
    type: 'rain',
    icon: '🌧️',
    title: '비 오는 밤엔 실내 라운지',
    description: '비 오는 날 분위기 있는 실내 공간을 추천해요',
    venues: [
      { name: '압구정라운지 디엠', reason: '프라이빗한 하이엔드 라운지', link: '/lounges/apgujeonglounge-dm' },
      { name: '일산명월관요정', reason: '거문고·해금 합주를 들으며 먹는 한정식', link: '/yojeong/ilsan/ilsanmyeongwolgwanyojeong' }, // [일산76-1] 지하 1층 가게라 「빗소리」는 근거 없음
      { name: '압구정클럽 컬러', reason: '금·토에 여는 지하 클럽', link: '/clubs/apgujeong/apgujeongclub-color' },
    ],
  },
  cloudy: {
    type: 'cloudy',
    icon: '☁️',
    title: '흐린 날엔 분위기 있는 곳으로',
    description: '아늑한 실내 공간을 추천합니다',
    venues: [
      { name: '일산룸', reason: '프라이빗한 모임 공간', link: '/rooms/ilsan/ilsanroom' },
      { name: '해운대고구려', reason: '해운대에서 이름난 룸', link: '/rooms/busan-haeundae/haeundaegoguryeo' },
    ],
  },
  snow: {
    type: 'snow',
    icon: '❄️',
    title: '눈 오는 날, 감성 터지는 밤',
    description: '따뜻한 실내에서 즐기는 밤 시간',
    venues: [
      { name: '일산명월관요정', reason: '따뜻한 한정식과 국악', link: '/yojeong/ilsan/ilsanmyeongwolgwanyojeong' },
      { name: '강남호빠 어게인', reason: '따뜻하고 분위기 좋은 호빠', link: '/hoppa/gangnam-hoppa-again' },
    ],
  },
  hot: {
    type: 'hot',
    icon: '🥵',
    title: '더운 날엔 시원한 실내로',
    description: '에어컨 빵빵한 곳에서 즐기세요',
    venues: [
      { name: '압구정클럽 하입', reason: '실내에서 보내는 시원한 밤', link: '/clubs/apgujeong/apgujeongclub-hype' },
      { name: '압구정클럽 컬러', reason: '금·토에 여는 실내 클럽', link: '/clubs/apgujeong/apgujeongclub-color' },
    ],
  },
  cold: {
    type: 'cold',
    icon: '🥶',
    title: '추운 날엔 따뜻한 실내에서',
    description: '따뜻하게 즐길 수 있는 곳을 추천해요',
    venues: [
      { name: '일산명월관요정', reason: '겨울 상차림에 굴떡국이 오르는 한정식', link: '/yojeong/ilsan/ilsanmyeongwolgwanyojeong' }, // [일산76-1] 온돌은 확인 자료(ilsanmyeongwolgwan-confirmed.json)에 없음
      { name: '일산룸', reason: '프라이빗한 따뜻한 공간', link: '/rooms/ilsan/ilsanroom' },
    ],
  },
};

function pickByMonth(): WeatherType {
  // 실제 기상 API 미연동 — 월별 결정적 톤만 노출 (Math.random 제거).
  const month = new Date().getMonth() + 1;
  if (month >= 6 && month <= 8) return 'hot';
  if (month >= 12 || month <= 2) return 'cold';
  if (month >= 3 && month <= 5) return 'clear';
  return 'cloudy';
}

export default function WeatherPicks() {
  const [weather, setWeather] = useState<WeatherRecommendation | null>(null);

  useEffect(() => {
    const type = pickByMonth();
    setWeather(WEATHER_RECS[type]);
  }, []);

  if (!weather) return null;

  return (
    <section className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6">
      <div className="overflow-hidden rounded-2xl border border-neon-border bg-gradient-to-r from-neon-surface via-neon-surface-2 to-neon-surface">
        <div className="p-6 sm:p-8">
          <div className="flex items-center gap-3 mb-4">
            <span className="text-4xl">{weather.icon}</span>
            <div>
              <h2 className="text-xl font-bold text-neon-text">{weather.title}</h2>
              <p className="text-sm text-neon-text-muted">{weather.description}</p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {weather.venues.map((venue) => (
              <Link
                key={venue.name}
                to={venue.link}
                className="group flex items-center gap-4 rounded-xl border border-neon-border bg-neon-surface/60 p-4 transition hover:border-neon-primary/40 hover:bg-neon-surface-2"
              >
                <div className="flex-1">
                  <p className="text-sm font-medium text-neon-text group-hover:text-neon-primary-light transition">{venue.name}</p>
                  <p className="mt-0.5 text-xs text-neon-text-muted">{venue.reason}</p>
                </div>
                <span className="text-neon-text-subtle group-hover:text-neon-primary-light transition">→</span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
