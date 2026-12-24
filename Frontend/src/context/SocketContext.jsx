import { createContext, useContext, useEffect, useState } from "react";

import { io } from "socket.io-client";
import { getValidAccessToken } from "../api/axios";
import { useAuth } from "./AuthContext";

const SocketContext = createContext(null);

const getValidSocketToken = async () => {
    try {
        return await getValidAccessToken();
    } catch (error) {
        if ([401, 403].includes(error.response?.status)) {
            window.dispatchEvent(new Event("auth:session-expired"));
        } else {
            console.error("Socket token refresh failed:", error);
        }
    }

    return null;
};

export const SocketProvider = ({children}) => {
    const { isAuthenticated } = useAuth();
    const [socket, setSocket] = useState(null);

    useEffect(() => {
        if (!isAuthenticated) {
            return;
        }

        let isActive = true;

        const connectSocket = async () => {
            const socketToken = await getValidSocketToken();

            if (!isActive) {
                return;
            }

            if (!socketToken) {
                return;
            }

            const nextSocket = io(import.meta.env.VITE_SOCKET_URL || "http://localhost:3000", {
                auth: socketToken ? { token: socketToken } : {},
                withCredentials: true,
                reconnection: false,
                transports: ["websocket"]
            });

            nextSocket.on("connect", () => {
                if (!isActive) {
                    nextSocket.disconnect();
                    return;
                }

                setSocket(nextSocket);
                console.log("Connected to socket server");
            });

            nextSocket.on("disconnect", () => {
                if (isActive) {
                    console.log("Disconnected from socket server");
                }
            });

            nextSocket.on("connect_error", (err) => {
                nextSocket.disconnect();
                setSocket(null);
                if (!isActive) {
                    return;
                }

                if (err.message?.toLowerCase().includes("authentication")) {
                    window.dispatchEvent(new Event("auth:session-expired"));
                    return;
                }

                console.error("Socket connection error:", err);
            });

            return nextSocket;
        };

        const nextSocket = connectSocket();

        return () => {
            isActive = false;
            if (nextSocket && typeof nextSocket.then === "function") {
                nextSocket.then((socketInstance) => {
                    socketInstance?.disconnect();
                });
                return;
            }

            nextSocket?.disconnect();
            setSocket(null);
        };
    }, [isAuthenticated]);

    return (
        <SocketContext.Provider value={socket}>
            {children}
        </SocketContext.Provider>
    )
}

export const useSocket = () => useContext(SocketContext);
