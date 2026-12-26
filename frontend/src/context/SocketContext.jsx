import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { AuthContext } from './AuthContext';
import { getAccessToken } from '../services/api';

export const SocketContext = createContext(null);

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

export function SocketProvider({ children }) {
  const { isAuthenticated, user, loading: authLoading } = useContext(AuthContext);
  const [connected, setConnected] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const socketRef = useRef(null);
  const [socketInstance, setSocketInstance] = useState(null);

  useEffect(() => {
    if (authLoading) return undefined;

    const token = isAuthenticated && user ? getAccessToken() : null;
    if (isAuthenticated && user && !token) return undefined;

    const socket = io(SOCKET_URL, {
      auth: token ? { token } : {},
      withCredentials: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
    });

    socketRef.current = socket;
    setSocketInstance(socket);

    socket.on('connect', () => {
      setConnected(true);
      setReconnecting(false);
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.io.on('reconnect_attempt', () => {
      setReconnecting(true);
      const latestToken = getAccessToken();
      socket.auth = latestToken ? { token: latestToken } : {};
    });

    socket.io.on('reconnect_failed', () => {
      setReconnecting(false);
    });

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
      setSocketInstance(null);
      setConnected(false);
    };
  }, [authLoading, isAuthenticated, user?.id]);

  return (
    <SocketContext.Provider value={{ socket: socketInstance, connected, reconnecting }}>
      {children}
    </SocketContext.Provider>
  );
}
