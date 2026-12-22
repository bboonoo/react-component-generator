// 로컬 개발 서버라 브라우저 Origin이 localhost 계열일 때만 허용한다.
// 외부 사이트가 서버 .env 키로 생성 요청을 보내는 것을 막는다. (Origin 헤더가 없는 curl 등은 허용)
const LOCAL_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

export function isAllowedOrigin(origin: string | null): boolean {
  if (origin === null) return true;
  return LOCAL_ORIGIN.test(origin);
}
