// FILE: frontend/src/components/MessageBubble.jsx
import { renderChatHtml } from '../sanitizeHtml';

// Bot trả lời bằng chính ngôn ngữ người dùng sử dụng trong hội thoại (backend/LLM đã xử lý),
// nên frontend hiển thị nguyên văn câu trả lời của bot, không dịch qua lại theo ngôn ngữ giao diện.
function BotBubbleText({ text }) {
  const sanitizedHtml = renderChatHtml(text);
  return <div className="chat-rich" data-no-translate dangerouslySetInnerHTML={{ __html: sanitizedHtml }} />;
}

export default function MessageBubble({ message }) {
  const isUser = message.sender === 'user';
  const rawText = message?.text ?? '';
  const displayText = typeof rawText === 'string' ? rawText : String(rawText ?? '');

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} bubble-in ${isUser ? 'bubble-in-user' : 'bubble-in-bot'}`}>
      <div
        className={[
          'chat-bubble max-w-[80%] text-sm transition-transform',
          isUser ? 'chat-bubble-user' : 'chat-bubble-bot'
        ].join(' ')}
        role="article"
        aria-label={isUser ? 'User message' : 'Bot message'}
      >
        {isUser ? (
          <span className="whitespace-pre-wrap" data-no-translate>{displayText}</span>
        ) : (
          <BotBubbleText text={displayText} />
        )}
      </div>
    </div>
  );
}
