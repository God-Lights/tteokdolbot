// 가짜 디스코드 서버용: JSON 본문 또는 멀티파트(FormData, PNG 첨부) 본문을 읽는다
export function bodyOf(init) {
  const b = init.body;
  if (typeof FormData !== "undefined" && b instanceof FormData) return { ...JSON.parse(b.get("payload_json")), file: b.get("files[0]") };
  return b ? JSON.parse(b) : null;
}
