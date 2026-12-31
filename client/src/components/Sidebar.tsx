import { LogOut, MessageSquare, Plus, Sparkles, Trash2, X } from "lucide-react";
import type { Conversation } from "../types/agent";

interface SidebarProps {
  conversations: Conversation[];
  activeConversationId: string | null;
  isOpen: boolean;
  onCloseMobile: () => void;
  onNewConversation: () => void;
  onSelectConversation: (id: string) => void;
  onDeleteConversation: (id: string) => void;
  onClearAllConversations: () => void;
  onLogout?: () => void;
}

export function Sidebar({
  conversations,
  activeConversationId,
  isOpen,
  onCloseMobile,
  onNewConversation,
  onSelectConversation,
  onDeleteConversation,
  onClearAllConversations,
  onLogout,
}: SidebarProps) {
  return (
    <>
      {isOpen && (
        <div
          className="sidebar-backdrop"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}
      <aside className={`sidebar ${isOpen ? "is-open" : ""}`} aria-label="Conversation history">
        <div className="sidebar-header">
          <div className="brand">
            <div className="brand-icon">
              <Sparkles size={16} />
            </div>
            <span className="brand-name">AI Creative Agent</span>
          </div>
          <button
            type="button"
            className="icon-btn mobile-only"
            onClick={onCloseMobile}
            aria-label="Close sidebar"
          >
            <X size={18} />
          </button>
        </div>

        <div className="sidebar-actions">
          <button
            type="button"
            className="new-chat-btn"
            onClick={() => {
              onNewConversation();
              onCloseMobile();
            }}
          >
            <Plus size={16} />
            <span>New conversation</span>
          </button>
        </div>

        <div className="sidebar-list-header">
          <span>Recent Sessions</span>
          {conversations.length > 0 && (
            <button
              type="button"
              className="clear-all-btn"
              onClick={onClearAllConversations}
              title="Clear all conversations"
            >
              Clear all
            </button>
          )}
        </div>

        <nav className="sidebar-list">
          {conversations.length === 0 ? (
            <p className="sidebar-empty">No saved conversations yet.</p>
          ) : (
            conversations.map((conv) => {
              const isActive = conv.id === activeConversationId;
              return (
                <div
                  key={conv.id}
                  className={`sidebar-item ${isActive ? "is-active" : ""}`}
                >
                  <button
                    type="button"
                    className="sidebar-item-btn"
                    onClick={() => {
                      onSelectConversation(conv.id);
                      onCloseMobile();
                    }}
                  >
                    <MessageSquare size={15} />
                    <span className="sidebar-item-title">{conv.title}</span>
                  </button>
                  <button
                    type="button"
                    className="sidebar-delete-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteConversation(conv.id);
                    }}
                    aria-label={`Delete conversation ${conv.title}`}
                    title="Delete conversation"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              );
            })
          )}
        </nav>

        <div className="sidebar-footer">
          <span className="sidebar-footer-note">Powered by official fal Agent SDK</span>
          {onLogout && (
            <button
              type="button"
              className="logout-btn"
              onClick={onLogout}
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut size={14} />
              <span>Sign out</span>
            </button>
          )}
        </div>
      </aside>
    </>
  );
}
