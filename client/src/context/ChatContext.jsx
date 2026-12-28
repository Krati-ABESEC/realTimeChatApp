import { createContext, useContext, useCallback, useState } from 'react';
import api from '../services/api';

const ChatContext = createContext(null);

export const ChatProvider = ({ children }) => {
  const [conversations, setConversations] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);
  const [loadingConversations, setLoadingConversations] = useState(false);

  const fetchConversations = useCallback(async () => {
    setLoadingConversations(true);
    try {
      const { data } = await api.get('/conversations');
      setConversations(data.conversations || []);
    } catch {
      setConversations([]);
    } finally {
      setLoadingConversations(false);
    }
  }, []);

  const startConversation = async (recipientId) => {
    const { data } = await api.post('/conversations', { recipientId });
    const conv = data.conversation;

    setConversations((prev) => {
      const exists = prev.some((c) => c._id === conv._id);
      return exists ? prev : [conv, ...prev];
    });
    setActiveConversation(conv);
    return conv;
  };

  return (
    <ChatContext.Provider
      value={{
        conversations,
        setConversations,
        activeConversation,
        setActiveConversation,
        loadingConversations,
        fetchConversations,
        startConversation,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
};

export const useChat = () => {
  const ctx = useContext(ChatContext);
  if (!ctx) throw new Error('useChat must be used within a ChatProvider');
  return ctx;
};