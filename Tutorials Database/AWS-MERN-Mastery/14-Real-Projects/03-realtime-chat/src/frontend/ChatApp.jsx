// Frontend React component for real-time chat
import { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';

const CHAT_URL = import.meta.env.VITE_CHAT_URL || 'http://localhost:5000';

export default function ChatApp({ accessToken, roomId = 'general' }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [connected, setConnected] = useState(false);
  const [typingUsers, setTypingUsers] = useState([]);
  const socketRef = useRef(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    // Load message history
    fetch(`${CHAT_URL}/api/rooms/${roomId}/messages`)
      .then(r => r.json())
      .then(setMessages);

    // Connect to Socket.io with auth token
    socketRef.current = io(CHAT_URL, {
      auth: { token: accessToken },
      transports: ['websocket'],
    });

    const socket = socketRef.current;

    socket.on('connect', () => {
      setConnected(true);
      socket.emit('join:room', roomId);
    });

    socket.on('disconnect', () => setConnected(false));

    socket.on('message:received', (msg) => {
      setMessages(prev => [...prev, msg]);
    });

    socket.on('user:typing', ({ name }) => {
      setTypingUsers(prev => [...new Set([...prev, name])]);
      setTimeout(() => setTypingUsers(prev => prev.filter(u => u !== name)), 3000);
    });

    return () => socket.disconnect();
  }, [accessToken, roomId]);

  // Auto-scroll to latest message
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = (e) => {
    e.preventDefault();
    if (!input.trim() || !connected) return;
    socketRef.current.emit('message:send', { content: input.trim(), roomId });
    setInput('');
  };

  const handleTyping = () => {
    socketRef.current.emit('typing:start', roomId);
  };

  return (
    <div className="flex flex-col h-screen max-w-2xl mx-auto bg-white">
      {/* Header */}
      <div className="p-4 border-b flex items-center justify-between">
        <h1 className="text-lg font-semibold">#{roomId}</h1>
        <span className={`text-sm ${connected ? 'text-green-500' : 'text-red-500'}`}>
          {connected ? '● Connected' : '○ Disconnected'}
        </span>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.map((msg) => (
          <div key={msg.id} className="flex gap-3">
            <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center text-sm font-medium shrink-0">
              {msg.userName?.[0]?.toUpperCase()}
            </div>
            <div>
              <div className="flex items-baseline gap-2">
                <span className="text-sm font-medium text-gray-900">{msg.userName}</span>
                <span className="text-xs text-gray-400">
                  {new Date(msg.timestamp).toLocaleTimeString()}
                </span>
              </div>
              <p className="text-gray-800 text-sm mt-0.5">{msg.content}</p>
            </div>
          </div>
        ))}
        {typingUsers.length > 0 && (
          <p className="text-xs text-gray-400 italic">
            {typingUsers.join(', ')} {typingUsers.length === 1 ? 'is' : 'are'} typing...
          </p>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <form onSubmit={sendMessage} className="p-4 border-t flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => { setInput(e.target.value); handleTyping(); }}
          placeholder={connected ? `Message #${roomId}` : 'Connecting...'}
          disabled={!connected}
          className="flex-1 px-3 py-2 border rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
          maxLength={2000}
        />
        <button
          type="submit"
          disabled={!input.trim() || !connected}
          className="px-4 py-2 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700 disabled:opacity-40"
        >
          Send
        </button>
      </form>
    </div>
  );
}
