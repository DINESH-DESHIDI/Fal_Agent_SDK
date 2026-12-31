import { useEffect, useRef, useState } from "react";
import { Menu } from "lucide-react";
import {
  answerPendingInput,
  cancelAgentResponse,
  fetchHealth,
  getAuthToken,
  loginUser,
  logoutUser,
  streamAgentTurn,
  verifySession,
} from "./api/agentApi";
import { ChatWorkspace } from "./components/ChatWorkspace";
import { LoginScreen } from "./components/LoginScreen";
import type { PromptSubmitPayload } from "./components/PromptComposer";
import { Sidebar } from "./components/Sidebar";
import { WelcomeScreen } from "./components/WelcomeScreen";
import type {
  AgentAnswer,
  AgentTurnResult,
  ChatMessage,
  Conversation,
} from "./types/agent";

function applyTurnResult(msg: ChatMessage, result: AgentTurnResult): ChatMessage {
  return {
    ...msg,
    responseId: result.responseId,
    status: result.status,
    phase: result.phase,
    text: result.outputText,
    images: result.images,
    activities: result.activities,
    pendingInputs: result.pendingInputs,
    error: result.error?.message ?? null,
  };
}
import {
  buildConversationTitle,
  clearAllConversations,
  loadConversations,
  saveConversations,
} from "./utils/storage";

function createId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function App() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() =>
    Boolean(getAuthToken())
  );
  const [conversations, setConversations] = useState<Conversation[]>(() =>
    loadConversations()
  );
  const [activeConversationId, setActiveConversationId] = useState<string | null>(() => {
    const loaded = loadConversations();
    return loaded.length > 0 ? loaded[0].id : null;
  });
  const [isStreaming, setIsStreaming] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [serverConfigured, setServerConfigured] = useState<boolean | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const activeResponseIdRef = useRef<string | null>(null);

  useEffect(() => {
    saveConversations(conversations);
  }, [conversations]);

  useEffect(() => {
    if (!getAuthToken()) return;
    verifySession()
      .then((user) => {
        if (!user) setIsAuthenticated(false);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    fetchHealth()
      .then((health) => setServerConfigured(health.configured))
      .catch(() => setServerConfigured(null));
  }, [isAuthenticated]);

  const handleLogin = async (id: string, password: string) => {
    await loginUser(id, password);
    setIsAuthenticated(true);
  };

  const handleLogout = () => {
    logoutUser();
    setIsAuthenticated(false);
  };

  if (!isAuthenticated) {
    return <LoginScreen onLogin={handleLogin} />;
  }

  const activeConversation =
    conversations.find((c) => c.id === activeConversationId) ?? null;

  const updateAssistantMessage = (
    convId: string,
    assistantMsgId: string,
    updater: (msg: ChatMessage) => ChatMessage,
    falConversationId?: string
  ) => {
    setConversations((prev) =>
      prev.map((conv) => {
        if (conv.id !== convId) return conv;
        return {
          ...conv,
          falConversationId: falConversationId || conv.falConversationId,
          updatedAt: new Date().toISOString(),
          messages: conv.messages.map((m) =>
            m.id === assistantMsgId ? updater(m) : m
          ),
        };
      })
    );
  };

  const runTurn = async (
    targetConvId: string,
    falConversationId: string | undefined,
    params: PromptSubmitPayload
  ) => {
    const now = new Date().toISOString();
    const userMsg: ChatMessage = {
      id: createId("msg"),
      role: "user",
      text: params.prompt,
      createdAt: now,
      uploadedImagePreviewUrl: params.imageFile
        ? URL.createObjectURL(params.imageFile)
        : undefined,
      uploadedImageName: params.imageFile?.name,
      requestedModel: params.model !== "auto" ? params.model : undefined,
    };

    const assistantMsgId = createId("msg");
    const assistantPlaceholder: ChatMessage = {
      id: assistantMsgId,
      role: "assistant",
      text: "",
      createdAt: now,
      status: "queued",
      phase: "queued",
      images: [],
      activities: [],
      pendingInputs: [],
    };

    setConversations((prev) =>
      prev.map((conv) =>
        conv.id === targetConvId
          ? {
              ...conv,
              updatedAt: now,
              messages: [...conv.messages, userMsg, assistantPlaceholder],
            }
          : conv
      )
    );

    const controller = new AbortController();
    abortControllerRef.current = controller;
    activeResponseIdRef.current = null;
    setIsStreaming(true);

    try {
      const finalResult = await streamAgentTurn({
        prompt: params.prompt,
        conversationId: falConversationId,
        model: params.model,
        aspectRatio: params.aspectRatio,
        imageFile: params.imageFile,
        signal: controller.signal,
        onUpdate: (snapshot) => {
          activeResponseIdRef.current = snapshot.responseId;
          updateAssistantMessage(
            targetConvId,
            assistantMsgId,
            (msg) => applyTurnResult(msg, snapshot),
            snapshot.conversationId
          );
        },
      });

      if (finalResult.status === "completed" && finalResult.images.length === 0 && !finalResult.outputText) {
        updateAssistantMessage(targetConvId, assistantMsgId, (msg) => ({
          ...msg,
          error: "The agent finished without producing an image or text output.",
        }));
      }
    } catch (err) {
      const message =
        err instanceof Error && err.name === "AbortError"
          ? "Generation was cancelled."
          : err instanceof Error
          ? err.message
          : "An unexpected error occurred.";

      updateAssistantMessage(targetConvId, assistantMsgId, (msg) => ({
        ...msg,
        status: "failed",
        phase: "finished",
        error: message,
      }));
    } finally {
      abortControllerRef.current = null;
      activeResponseIdRef.current = null;
      setIsStreaming(false);
    }
  };

  const handleStartNewConversation = async (params: PromptSubmitPayload) => {
    const newConvId = createId("conv");
    const now = new Date().toISOString();
    const newConversation: Conversation = {
      id: newConvId,
      title: buildConversationTitle(params.prompt),
      createdAt: now,
      updatedAt: now,
      messages: [],
    };

    setConversations((prev) => [newConversation, ...prev]);
    setActiveConversationId(newConvId);

    await runTurn(newConvId, undefined, params);
  };

  const handleSendFollowUp = async (params: PromptSubmitPayload) => {
    if (!activeConversation) return;
    await runTurn(activeConversation.id, activeConversation.falConversationId, params);
  };

  const handleAnswerPendingInput = async (
    responseId: string,
    inputRequestId: string,
    answer: AgentAnswer
  ) => {
    if (!activeConversation) return;
    const targetMsg = [...activeConversation.messages]
      .reverse()
      .find((m) => m.role === "assistant" && m.responseId === responseId);
    if (!targetMsg) return;

    setIsStreaming(true);
    try {
      const result = await answerPendingInput({
        responseId,
        inputRequestId,
        answer,
      });

      updateAssistantMessage(
        activeConversation.id,
        targetMsg.id,
        (msg) => applyTurnResult(msg, result),
        result.conversationId
      );
    } catch (err) {
      updateAssistantMessage(activeConversation.id, targetMsg.id, (msg) => ({
        ...msg,
        error: err instanceof Error ? err.message : "Failed to submit answer.",
      }));
    } finally {
      setIsStreaming(false);
    }
  };

  const handleCancelStreaming = () => {
    if (activeResponseIdRef.current) {
      void cancelAgentResponse(activeResponseIdRef.current).catch(() => {});
    }
    abortControllerRef.current?.abort();
  };

  const handleDeleteConversation = (id: string) => {
    setConversations((prev) => {
      const next = prev.filter((c) => c.id !== id);
      if (activeConversationId === id) {
        setActiveConversationId(next.length > 0 ? next[0].id : null);
      }
      return next;
    });
  };

  const handleClearAll = () => {
    clearAllConversations();
    setConversations([]);
    setActiveConversationId(null);
  };

  return (
    <div className="app-shell">
      <Sidebar
        conversations={conversations}
        activeConversationId={activeConversationId}
        isOpen={sidebarOpen}
        onCloseMobile={() => setSidebarOpen(false)}
        onNewConversation={() => setActiveConversationId(null)}
        onSelectConversation={(id) => setActiveConversationId(id)}
        onDeleteConversation={handleDeleteConversation}
        onClearAllConversations={handleClearAll}
        onLogout={handleLogout}
      />

      <main className="main-area">
        <header className="topbar">
          <button
            type="button"
            className="icon-btn mobile-only"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open sidebar"
          >
            <Menu size={20} />
          </button>
          <div className="topbar-title">
            {activeConversation ? activeConversation.title : "New Creative Session"}
          </div>
        </header>

        {activeConversation ? (
          <ChatWorkspace
            conversation={activeConversation}
            isStreaming={isStreaming}
            onSendMessage={handleSendFollowUp}
            onAnswerPendingInput={handleAnswerPendingInput}
            onCancelStreaming={handleCancelStreaming}
          />
        ) : (
          <WelcomeScreen
            isSubmitting={isStreaming}
            serverConfigured={serverConfigured}
            onSubmitPrompt={handleStartNewConversation}
          />
        )}
      </main>
    </div>
  );
}

export default App;
