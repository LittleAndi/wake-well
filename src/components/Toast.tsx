import { say, useMessage } from '@/lib/store';

export const Toast = () => {
  const message = useMessage();
  return (
    <div className="toast" role={message?.error ? 'alert' : 'status'} data-empty={!message}>
      {message && (
        <>
          <span>{message.text}</span>
          {message.undo ? <button onClick={message.undo}>Undo</button> : <button onClick={() => say(null)}>Close</button>}
        </>
      )}
    </div>
  );
};
