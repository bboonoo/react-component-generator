import { useEffect, useRef } from 'react';

interface StreamingCardProps {
  code: string;
}

// 생성 중인 코드를 실시간으로 보여주는 카드. 완료되면 App이 ComponentCard(미리보기 탭)로 교체한다.
export function StreamingCard({ code }: StreamingCardProps) {
  const blockRef = useRef<HTMLPreElement>(null);

  useEffect(() => {
    const block = blockRef.current;
    if (block) block.scrollTop = block.scrollHeight;
  }, [code]);

  return (
    <div className="window component-card streaming-card">
      <div className="titlebar">
        <span>생성 중</span>
      </div>
      <div className="card-tabs">
        <button className="tab" disabled>
          미리보기
        </button>
        <button className="tab tab--active">코드</button>
      </div>
      <div className="card-content">
        <div className="code-panel">
          <div className="panel-header">
            <h3 role="status">코드를 생성하고 있습니다...</h3>
          </div>
          <pre className="code-block" ref={blockRef}>
            <code>{code}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}
