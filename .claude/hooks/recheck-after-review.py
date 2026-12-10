# Stop 훅: 사용자가 검수를 요청한 턴이 끝나려 할 때, 한 번 더 처음부터 다시 검수하게 한다.
# 사용자 요청 (2026-12-11, 원문): "너가 큰 검수하거나 큰 작업을 하고나면 처음에는 반드시 문제가 있어.
#   그러니 내가 검수해달라하면, 검수 과정과 작업 과정이 끝나고 자동 훅으로 다시 이전 과정을 검수해서 문제들을 잡아내기를 원해."
# 동작:
#   - 마지막 사용자 메시지에 "검수"·"점검"·"리뷰"가 있고, 그 뒤 Claude가 도구를 한 번 이상 썼으면 멈춤을 한 번 막고 다시 검수를 지시한다.
#   - 다시 검수가 끝나 또 멈출 때는 stop_hook_active가 true라서 그냥 통과한다(한 턴에 한 번만, 무한 반복 없음).
#   - 무엇이든 읽지 못하면 아무것도 하지 않고 통과한다(훅이 작업을 막아 버리지 않도록).
import json
import re
import sys

KEYWORDS = re.compile(r"검수|점검|리뷰")

REASON = (
    "[다시 검수 훅] 이번 턴은 사용자가 검수를 요청한 턴입니다. 끝내기 전에 한 번 더 처음부터 다시 검수합니다. "
    "이유: 사용자 말로 \"큰 검수나 큰 작업을 하고 나면 처음에는 반드시 문제가 있다\"고 했고, 자동으로 다시 검수해 문제를 잡기를 원했습니다.\n"
    "1. 이번 턴에 한 검수와 고친 것을 처음부터 다시 봅니다. 고친 곳이 새 문제를 만들지 않았는지, "
    "검수에서 빠뜨린 경우(화면 크기 1440·1280·375, 인쇄, 링크, 콘솔 오류, 문서·profile.md와의 사실 대조, 작성법)가 없는지, "
    "보고한 수치가 실제로 잰 값인지 확인합니다. 앞 검수의 결론을 믿고 확인만 하지 말고, 직접 다시 엽니다.\n"
    "2. 문제가 있으면 고치고 다시 잽니다. 공개 레포 커밋·푸시는 사용자가 이번에 허락한 것만 합니다.\n"
    "3. 사용자에게 다시 검수에서 찾은 것·고친 것·보지 못한 것을 짧게 덧붙여 알립니다. 찾은 것이 없으면 무엇을 다시 봤는지 한두 줄로만 알립니다."
)


def user_text(entry):
    """사용자가 직접 쓴 메시지면 그 글을, 도구 결과·시스템 메시지면 None을 돌려준다."""
    if entry.get("type") != "user" or entry.get("isMeta"):
        return None
    content = (entry.get("message") or {}).get("content")
    if isinstance(content, str):
        text = content
    elif isinstance(content, list):
        if any(isinstance(b, dict) and b.get("type") == "tool_result" for b in content):
            return None
        text = "\n".join(b.get("text", "") for b in content if isinstance(b, dict) and b.get("type") == "text")
    else:
        return None
    text = text.strip()
    # 명령 출력·작업 알림처럼 꺾쇠 태그로 시작하는 것은 사용자가 쓴 글이 아니다.
    if not text or text.startswith("<"):
        return None
    return text


def main():
    data = json.loads(sys.stdin.buffer.read().decode("utf-8") or "{}")
    if data.get("stop_hook_active"):
        return
    path = data.get("transcript_path")
    if not path:
        return
    entries = []
    with open(path, encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line:
                try:
                    entries.append(json.loads(line))
                except ValueError:
                    pass
    last = None
    for i in range(len(entries) - 1, -1, -1):
        text = user_text(entries[i])
        if text is not None:
            last = (i, text)
            break
    if not last or not KEYWORDS.search(last[1]):
        return
    used_tools = any(
        e.get("type") == "assistant"
        and any(isinstance(b, dict) and b.get("type") == "tool_use" for b in ((e.get("message") or {}).get("content") or []))
        for e in entries[last[0] + 1:]
    )
    if not used_tools:
        return
    sys.stdout.buffer.write(json.dumps({"decision": "block", "reason": REASON}, ensure_ascii=False).encode("utf-8"))


try:
    main()
except Exception:
    pass
